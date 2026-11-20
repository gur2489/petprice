"""하루 1회 실행하는 가격 수집기.

사용법:
    python -m collector.collect              # 수집 후 저장
    python -m collector.collect --dry-run    # 저장하지 않고 결과만 출력
    python -m collector.collect --only dog-supplement   # 특정 분류만

결과:
    data/prices/YYYY-MM.csv     날짜별 가격 (같은 날 다시 실행하면 그날 기록을 덮어씀)
    data/catalog/aboutpet.json  상품 정보 (이름, 브랜드, 분류, 리뷰 수, 처음·마지막 확인일)

수집 원칙 (docs/PLAN.md 8장):
- robots.txt가 허용하는 공개 페이지만 요청한다.
- 요청 사이에 REQUEST_DELAY_SEC 이상 쉰다.
- 차단 신호(403, 429, WAF 챌린지)를 받으면 우회하지 않고 즉시 멈춘다.
- User-Agent에 서비스 이름과 연락처를 밝힌다 (환경변수 BOT_CONTACT).
"""

from __future__ import annotations

import argparse
import csv
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .sellers import aboutpet

ROOT = Path(__file__).resolve().parent.parent
PRICES_DIR = ROOT / "data" / "prices"
CATALOG_DIR = ROOT / "data" / "catalog"

REQUEST_DELAY_SEC = 4.0
TIMEOUT_SEC = 30
KST = timezone(timedelta(hours=9))

PRICE_FIELDS = ["date", "seller", "product_id", "price", "list_price", "sold_out"]


class Blocked(Exception):
    """사이트가 자동 접근을 막았다는 신호. 우회하지 않고 멈춘다."""


def user_agent() -> str:
    contact = os.environ.get("BOT_CONTACT", "").strip()
    suffix = f"; +{contact}" if contact else ""
    return f"PetPriceBot/0.1 (price history for pet products{suffix})"


def request(url: str, form: dict | None = None) -> str:
    headers = {"User-Agent": user_agent()}
    data = None
    if form is not None:
        data = urllib.parse.urlencode(form).encode()
        headers["X-Requested-With"] = "XMLHttpRequest"
    req = urllib.request.Request(url, data=data, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT_SEC) as res:
            if res.headers.get("x-amzn-waf-action"):
                raise Blocked(f"WAF 챌린지: {url}")
            if res.status != 200:
                raise Blocked(f"HTTP {res.status}: {url}")
            return res.read().decode("utf-8", errors="replace")
    except urllib.error.HTTPError as e:
        if e.code in (403, 429) or e.headers.get("x-amzn-waf-action"):
            raise Blocked(f"HTTP {e.code}: {url}") from e
        raise


class Collector:
    def __init__(self) -> None:
        self.request_count = 0

    def fetch(self, url: str, form: dict | None = None) -> str:
        if self.request_count:
            time.sleep(REQUEST_DELAY_SEC)
        self.request_count += 1
        return request(url, form)

    def collect_aboutpet(self, only: str | None) -> tuple[dict[str, dict], list[str]]:
        """사료·영양제 카테고리 전체를 돌며 상품별 최신 정보를 모은다."""
        products: dict[str, dict] = {}
        errors: list[str] = []
        for ours, large, mid, leaf in aboutpet.CATEGORIES:
            if only and ours != only:
                continue
            offset, total = 0, None
            while total is None or offset < total:
                try:
                    page = self.fetch(
                        aboutpet.LIST_URL, aboutpet.list_request(large, mid, leaf, offset)
                    )
                    total, items = aboutpet.parse_list(page)
                except aboutpet.ParseError as e:
                    errors.append(f"{ours}/{leaf}@{offset}: {e}")
                    break
                except (urllib.error.URLError, TimeoutError) as e:
                    errors.append(f"{ours}/{leaf}@{offset}: 네트워크 오류 {e}")
                    break
                if not items:
                    break
                for item in items:
                    # 여러 소분류에 걸친 상품은 처음 본 분류를 쓴다
                    products.setdefault(item["id"], {**item, "category": ours})
                offset += len(items)
            print(f"  {ours:<15} {leaf:>10}: {total if total is not None else '?'}개")
        return products, errors


def save_prices(products: dict[str, dict], seller: str, day: str) -> Path:
    """그날 가격을 월별 CSV에 기록한다. 같은 날·같은 판매처 기록은 교체한다."""
    PRICES_DIR.mkdir(parents=True, exist_ok=True)
    path = PRICES_DIR / f"{day[:7]}.csv"
    kept: list[dict] = []
    if path.exists():
        with path.open(newline="", encoding="utf-8") as f:
            kept = [r for r in csv.DictReader(f) if not (r["date"] == day and r["seller"] == seller)]
    new_rows = [
        {
            "date": day,
            "seller": seller,
            "product_id": pid,
            "price": p["price"],
            "list_price": p["list_price"] if p["list_price"] is not None else "",
            "sold_out": int(p["sold_out"]),
        }
        for pid, p in sorted(products.items())
    ]
    with path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=PRICE_FIELDS, lineterminator="\n")
        writer.writeheader()
        writer.writerows(kept + new_rows)
    return path


def save_catalog(products: dict[str, dict], seller: str, day: str) -> Path:
    """상품 정보를 갱신한다. 이번에 안 보인 상품도 지우지 않고 last_seen만 그대로 둔다."""
    CATALOG_DIR.mkdir(parents=True, exist_ok=True)
    path = CATALOG_DIR / f"{seller}.json"
    catalog: dict[str, dict] = {}
    if path.exists():
        catalog = json.loads(path.read_text(encoding="utf-8"))
    for pid, p in products.items():
        entry = catalog.get(pid, {"first_seen": day})
        entry.update(
            title=p["title"],
            brand=p["brand"],
            category=p["category"],
            review_count=p["review_count"],
            rating=p["rating"],
            image=p.get("image"),
            last_seen=day,
        )
        catalog[pid] = entry
    path.write_text(
        json.dumps(dict(sorted(catalog.items())), ensure_ascii=False, indent=1) + "\n",
        encoding="utf-8",
    )
    return path


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="반려동물 사료·영양제 가격 수집기")
    parser.add_argument("--dry-run", action="store_true", help="저장하지 않고 출력만")
    parser.add_argument(
        "--only",
        choices=sorted({c[0] for c in aboutpet.CATEGORIES}),
        help="특정 분류만 수집",
    )
    args = parser.parse_args(argv)

    # Windows 콘솔에서 한글이 깨지지 않도록
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stderr.reconfigure(encoding="utf-8")

    day = datetime.now(KST).strftime("%Y-%m-%d")
    collector = Collector()
    print(f"[{aboutpet.SELLER}] {day} 수집 시작")
    try:
        products, errors = collector.collect_aboutpet(args.only)
    except Blocked as e:
        print(f"[중단] 차단 신호를 받아 수집을 멈춥니다. 저장하지 않습니다: {e}", file=sys.stderr)
        return 2

    by_cat: dict[str, int] = {}
    for p in products.values():
        by_cat[p["category"]] = by_cat.get(p["category"], 0) + 1
    print(f"요청 {collector.request_count}회, 상품 {len(products)}개 {by_cat}")
    for err in errors:
        print(f"[오류] {err}", file=sys.stderr)

    if not args.dry_run and products:
        print(f"저장: {save_prices(products, aboutpet.SELLER, day).relative_to(ROOT)}")
        print(f"저장: {save_catalog(products, aboutpet.SELLER, day).relative_to(ROOT)}")

    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
