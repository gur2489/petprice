"""용량을 모르는 상품을, 같은 제품이면서 상품명에 용량이 적힌 쿠팡 상품으로 다시 연결한다.

쿠팡 파트너스 API는 상품 옵션의 용량을 따로 주지 않고 상품명만 준다. 그래서 상품명에 용량이 없으면
100g당 가격을 계산할 수 없다. 같은 제품을 파는 쿠팡 상품 중에는 "…, 6kg, 1개"처럼 용량이 적힌 것이 많으므로
그쪽으로 연결을 바꾼다 (제품이 같은지는 coupang_add.py 의 엄격한 짝짓기 규칙으로 확인한다).

  python tools/fix_sizes.py --dry-run   바꿀 후보만 보기
  python tools/fix_sizes.py             바꾸고 저장 (상품 id 와 주소는 그대로, 링크·가격 기록만 새 상품으로)

- 용량은 추정하지 않는다. 상품명에 용량이 딱 하나 적힌 쿠팡 상품만 쓴다.
- 바꿀 후보가 없으면 그대로 둔다 (100g당 가격은 비워 둔다).
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from coupang_api import ApiError, Client, RateLimited, product_page_url  # noqa: E402
from collect_prices import PRODUCTS, link_info, load_prices, record, save_prices, save_products, today_kst  # noqa: E402
from coupang_add import CATALOG, CATALOG_MIN_SCORE, NOT_SINGLE, SKIP_CATEGORY, _base_name, catalog_score  # noqa: E402
from fill_ingredients import same_product  # noqa: E402

WEIGHT = re.compile(r"(\d+(?:\.\d+)?)\s*(kg|g)(?![a-z])", re.I)


def grams(name: str | None) -> float | None:
    """상품명에 적힌 총 용량(g). 사이트(web/lib/units.ts parseTotalGrams)와 같은 규칙.

    "…, 1kg, 4개" → 4000, "7kg x 2개" → 14000, "1.2kg(400g3개)" → 1200 (총량과 낱개가 함께 적힌 경우)
    서로 다른 용량이 섞여 있거나(옵션 모음) 없으면 None.
    """
    if not name or re.search(r"모아보기|골라담기|택\s*1|선택", name):
        return None
    cleaned = re.sub(r"exp\s*[\d.]+", " ", name, flags=re.I)
    # 괄호 속 소분 정보("(300gx20개)")는 총량이 아니라 낱개 구성이라 뺀다 (사이트 규칙과 같음)
    cleaned = re.sub(r"\([^)]*\)", lambda m: " " if re.search(r"[xX×*]\s*\d", m.group(0)) else m.group(0), cleaned)
    found = [float(n) * (1000 if u.lower() == "kg" else 1) for n, u in WEIGHT.findall(cleaned)]
    distinct = sorted(set(found))
    if len(distinct) == 2:
        # 총량(낱개 × 개수)이 함께 적힌 경우: 큰 값이 작은 값의 정수배면 큰 값이 총량
        small, big = distinct
        k = big / small
        # 개수 앞에 'x'·'g' 가 붙어도 되게 (예: "300gx20개", "400g3개") 숫자 경계만 본다
        if abs(k - round(k)) < 0.01 and re.search(rf"(?<!\d){round(k)}\s*(?:개|팩|봉|입)", cleaned):
            return big
        return None
    if len(distinct) != 1:
        return None
    unit = distinct[0]
    mult = 1
    m = re.search(r"(\d+)\s*개\s*세트", cleaned)
    if m:
        mult *= int(m.group(1))
    after = cleaned[WEIGHT.search(cleaned).start():]
    t = re.search(r"[xX×*]\s*(\d+)", after) or re.search(r"(\d+)\s*(?:개입|팩|캔|봉|개)(?!\s*세트)", after)
    if t:
        mult *= int(t.group(1))
    total = unit * mult
    return total if 0 < total <= 100_000 else None


def pack_sizes(name: str) -> list[str]:
    """상품명에 적힌 판매 용량들. '모아보기(400g/1.2/4/10kg)' 처럼 단위가 뒤에만 붙은 묶음도 읽는다."""
    out: list[str] = []
    for group in re.findall(r"\(([^)]*)\)", name) + [name]:
        parts = re.split(r"[/,·]", group)
        unit = None
        for part in reversed(parts):  # 뒤쪽 단위를 앞쪽 숫자에 붙인다
            m = re.search(r"(\d+(?:\.\d+)?)\s*(kg|g)?\b", part.strip(), re.I)
            if not m:
                continue
            unit = (m.group(2) or unit or "").lower()
            if unit:
                out.append(f"{m.group(1)}{unit}")
    return list(dict.fromkeys(out))


# 판매 용량을 모를 때 검색어에 붙여 볼 흔한 용량 (검색어에만 쓰고, 용량 자체는 쿠팡 상품명에 적힌 값만 쓴다)
COMMON = {"dog": ["2kg", "6kg", "1.5kg"], "cat": ["1.5kg", "2kg", "4kg"]}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    client = Client.from_env()
    if not client:
        print("COUPANG_ACCESS_KEY, COUPANG_SECRET_KEY 환경 변수가 없습니다.")
        return 1

    doc = json.loads(PRODUCTS.read_text(encoding="utf-8"))
    catalog = {c["id"]: c for c in json.loads(CATALOG.read_text(encoding="utf-8"))} if CATALOG.exists() else {}
    blocked = PRODUCTS.parent / "coupang-blocked.json"
    taken = {str((p.get("coupang") or {}).get("vendorItemId")) for p in doc["products"]}
    if blocked.exists():
        taken |= set(json.loads(blocked.read_text(encoding="utf-8")).get("products", {}))

    # 못 찾은 상품은 7일 뒤에 다시 찾는다 (매일 전부 다시 검색하면 API 호출이 너무 많다)
    week_ago = (dt.date.fromisoformat(today_kst()) - dt.timedelta(days=7)).isoformat()
    todo = [
        p for p in doc["products"]
        if p["category"].rsplit("-", 1)[-1] in ("food", "supplement")  # 간식·용품은 용량 찾기를 하지 않는다
        and p.get("coupang") and not p["coupang"].get("grams") and not (grams(p["coupang"].get("name")) or grams(p["name"]))
        and (p["coupang"].get("sizeTriedAt") or "") <= week_ago
    ]
    print(f"용량을 모르는 상품 {len(todo)}개")
    catalog_list = list(catalog.values())
    picks = []
    def pick_size(p) -> None:
            src = catalog.get(p.get("aboutpetId"))
            base = _base_name(src["name"]) if src else _base_name(p["name"])
            brand = (src or {}).get("brand") or p.get("brand") or ""
            species = "dog" if p["category"].startswith("dog") else "cat"
            seen: dict[str, object] = {}

            def look(queries) -> list:
                for q in dict.fromkeys(q for q in queries if q):
                    try:
                        found = client.search(q[:50])  # 쿠팡 검색어는 50자까지
                    except RateLimited:
                        raise
                    except ApiError as e:
                        print(f"  (검색 실패, 건너뜀: {e})")
                        continue
                    for it in found:
                        seen.setdefault(str(it.vendor_item_id), it)
                out = []
                for it in seen.values():
                    if str(it.vendor_item_id) in taken or it.price <= 0 or SKIP_CATEGORY.search(it.category or "") or NOT_SINGLE.search(it.name):
                        continue
                    g = grams(it.name)
                    if not g or g < 300:  # 300g 미만은 체험용·습식이라 사료 단위 가격 비교에 쓰지 않는다
                        continue
                    s = catalog_score(base, brand, species, it.name)
                    if s >= CATALOG_MIN_SCORE:
                        out.append((s, it.rank, it, g))
                return out

            # 1차: 상품명으로 검색
            cands = look([p["coupang"].get("keyword"), base, _base_name(p["name"])])
            # 2차: 판매 용량을 검색어에 붙여 '…, 4kg, 1개' 처럼 용량이 적힌 쿠팡 상품을 찾는다
            if not cands:
                sizes: list[str] = []
                for c in catalog_list:
                    if src and c["species"] == src["species"] and same_product(c["name"], src["name"]):
                        sizes += pack_sizes(c["name"])
                sizes = [z for z in dict.fromkeys(sizes) if grams(z) and grams(z) >= 300][:4] or COMMON[species]
                short = base[: 50 - 7]
                cands = look([f"{short} {z}" for z in sizes])
            if not cands:
                print(f"✗ {p['name'][:50]}")
                p["coupang"]["sizeTriedAt"] = today_kst()
                return
            # 같은 제품이면 100g당 가격이 가장 낮은 쿠팡 상품을 고른다 (검색 순위가 높아도 비싸게 파는 곳이 있다)
            cands.sort(key=lambda x: (-x[0], x[2].price / x[3]))
            s, _, it, g = cands[0]
            taken.add(str(it.vendor_item_id))
            picks.append((p, it))
            print(f"✓ {p['name'][:50]}\n    → {it.price:,}원 {it.name}  ({g:g}g, 일치도 {s:.0%})")

    for p in todo:
        try:
            pick_size(p)
        except RateLimited as e:  # 이번 시간 검색 몫을 다 쓰면 여기까지 찾은 것만 반영하고 나머지는 다음 실행에서
            print(f"::notice::{e}")
            break

    if args.dry_run or not picks:
        print(f"\n바꿀 상품 {len(picks)}개 (API 호출 {client.calls}회)")
        if not args.dry_run:
            save_products(doc)  # 못 찾은 날짜 기록
        return 0
    links = client.deeplinks([product_page_url(it) for _, it in picks])
    prices = load_prices()
    date = today_kst()
    done = 0
    for p, it in picks:
        short = links.get(product_page_url(it))
        if not short:
            continue
        p["link"] = short
        p["coupang"] = {**link_info(it, p["coupang"].get("keyword") or p["name"], "size"), "linkFor": it.vendor_item_id}
        p["name"] = it.name
        prices["products"].pop(p["id"], None)  # 다른 쿠팡 상품이라 이전 가격 기록과 이어 붙이지 않는다
        record(prices, p["id"], date, it)
        done += 1
    save_products(doc)
    save_prices(prices)
    print(f"\n{done}개를 용량이 적힌 쿠팡 상품으로 바꿨습니다 (API 호출 {client.calls}회)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
