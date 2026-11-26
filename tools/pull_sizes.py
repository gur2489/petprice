"""관리자 확장 프로그램이 쿠팡 상품 페이지에서 확인해 저장한 총 중량을 상품 데이터에 넣는다 (매일 가격 수집 때 실행).

  python tools/pull_sizes.py            https://mnbap.com/api/sizes 에서 받아 data/products.json 에 반영
  python tools/pull_sizes.py --dry-run  반영할 것만 보기

- 쿠팡 옵션 번호(vendorItemId)가 같은 상품에만 넣는다. 다른 옵션으로 연결이 바뀐 상품에는 넣지 않는다.
- 넣는 값: coupang.grams (총 중량 g), gramsSource "coupang-page", gramsAt (확인한 날)
- 쿠팡 페이지의 상품명(옵션이 붙은 이름, 예: "…, 1kg, 4개")이 지금 이름에 옵션만 더한 것이면 그 이름을 사이트 상품명으로 쓴다
"""

from __future__ import annotations

import argparse
import json
import sys
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from collect_prices import PRODUCTS, save_products  # noqa: E402
from fix_sizes import grams as name_grams  # noqa: E402

import re  # noqa: E402


def _flat(s: str) -> str:
    return re.sub(r"[\s,·/()\[\]]+", "", s or "").lower()


def better_name(current: str, title: str | None, brand: str | None, grams: int) -> str | None:
    """쿠팡 페이지 상품명이 지금 이름에 옵션(용량·개수)만 더한 같은 상품이면 그 이름. 아니면 None"""
    if not title or title == current:
        return None
    if brand and _flat(brand) not in _flat(title):
        return None
    if _flat(current) not in _flat(title):
        return None
    g = name_grams(title)
    if g is not None and abs(g - grams) > 1:
        return None  # 이름의 용량이 확인한 총 중량과 다르면 쓰지 않는다
    return title

def snap(grams: int, price: int, unit: int) -> int:
    """쿠팡 100g당 가격이 원 단위로 반올림돼 있어서, 그걸로 거꾸로 구한 무게는 3,999g 처럼 조금 어긋난다.
    100g당 가격이 반올림 전에 있을 수 있는 범위(unit ± 0.5원)에 들어가는 무게 중 딱 떨어지는 값(100g, 10g 단위)이 있으면 그 값을 쓴다."""
    if not (price and unit and unit > 0.5):
        return grams
    lo, hi = price * 100 / (unit + 0.5), price * 100 / (unit - 0.5)
    for step in (100, 10):
        cands = [g for g in range(int(lo // step) * step, int(hi) + step, step) if lo <= g <= hi]
        if cands:
            return min(cands, key=lambda g: abs(g - grams))
    return grams


API = "https://mnbap.com/api/sizes"
UA = "MnbapBot/0.1 (size sync; +https://mnbap.com)"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    try:
        with urllib.request.urlopen(urllib.request.Request(API, headers={"User-Agent": UA}), timeout=30) as r:
            items = json.loads(r.read().decode("utf-8")).get("items", [])
    except Exception as e:  # 서버가 잠시 안 되면 오늘은 건너뛴다
        print(f"::warning::용량 목록을 받지 못했어요: {e}")
        return 0
    sizes = {str(x["vendorItemId"]): x for x in items if 100 <= int(x.get("grams") or 0) <= 50_000}
    doc = json.loads(PRODUCTS.read_text(encoding="utf-8"))
    changed = 0
    for p in doc["products"]:
        c = p.get("coupang") or {}
        s = sizes.get(str(c.get("vendorItemId")))
        if not s:
            continue
        g = snap(int(s["grams"]), int(s.get("price") or 0), int(s.get("unitPrice") or 0))
        name = better_name(p["name"], s.get("title"), p.get("brand"), g)
        if c.get("grams") == g and not name:
            continue
        print(f"✓ {p['id']} {p['name'][:40]} → {g:,}g" + (f"  (이름: {name})" if name else ""))
        if not args.dry_run:
            c["grams"] = g
            c["gramsSource"] = "coupang-page"
            c["gramsAt"] = str(s.get("readAt") or "")[:10]
            if name:
                p["name"] = name
                c["name"] = name
        changed += 1
    if changed and not args.dry_run:
        save_products(doc)
    print(f"용량 반영 {changed}개")
    return 0


if __name__ == "__main__":
    sys.exit(main())
