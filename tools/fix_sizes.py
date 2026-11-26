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
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from coupang_api import ApiError, Client, product_page_url  # noqa: E402
from collect_prices import PRODUCTS, link_info, load_prices, record, save_prices, save_products, today_kst  # noqa: E402
from coupang_add import CATALOG, CATALOG_MIN_SCORE, NOT_SINGLE, SKIP_CATEGORY, _base_name, catalog_score  # noqa: E402

WEIGHT = re.compile(r"(\d+(?:\.\d+)?)\s*(kg|g)(?![a-z])", re.I)


def grams(name: str | None) -> float | None:
    """상품명에 적힌 용량(g). 서로 다른 용량이 여럿이거나 없으면 None."""
    if not name or re.search(r"모아보기|골라담기|택\s*1|선택", name):
        return None
    found = {float(n) * (1000 if u.lower() == "kg" else 1) for n, u in WEIGHT.findall(re.sub(r"exp\s*[\d.]+", " ", name, flags=re.I))}
    return found.pop() if len(found) == 1 else None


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

    todo = [p for p in doc["products"] if p.get("coupang") and not (grams(p["coupang"].get("name")) or grams(p["name"]))]
    print(f"용량을 모르는 상품 {len(todo)}개")
    picks = []
    for p in todo:
        src = catalog.get(p.get("aboutpetId"))
        base = _base_name(src["name"]) if src else _base_name(p["name"])
        brand = (src or {}).get("brand") or p.get("brand") or ""
        species = "dog" if p["category"].startswith("dog") else "cat"
        seen: dict[str, object] = {}
        for q in dict.fromkeys([p["coupang"].get("keyword"), base, _base_name(p["name"])]):
            if q:
                try:
                    found = client.search(q[:50])  # 쿠팡 검색어는 50자까지
                except ApiError as e:
                    print(f"  (검색 실패, 건너뜀: {e})")
                    continue
                for it in found:
                    seen.setdefault(str(it.vendor_item_id), it)
        cands = []
        for it in seen.values():
            if str(it.vendor_item_id) in taken or it.price <= 0 or SKIP_CATEGORY.search(it.category or "") or NOT_SINGLE.search(it.name):
                continue
            g = grams(it.name)
            if not g or g < 300:  # 300g 미만은 체험용·습식이라 사료 단위 가격 비교에 쓰지 않는다
                continue
            s = catalog_score(base, brand, species, it.name)
            if s >= CATALOG_MIN_SCORE:
                cands.append((s, it.rank, it, g))
        if not cands:
            print(f"✗ {p['name'][:50]}")
            continue
        # 같은 제품이면 100g당 가격이 가장 낮은 쿠팡 상품을 고른다 (검색 순위가 높아도 비싸게 파는 곳이 있다)
        cands.sort(key=lambda x: (-x[0], x[2].price / x[3]))
        s, _, it, g = cands[0]
        taken.add(str(it.vendor_item_id))
        picks.append((p, it))
        print(f"✓ {p['name'][:50]}\n    → {it.price:,}원 {it.name}  ({g:g}g, 일치도 {s:.0%})")

    if args.dry_run or not picks:
        print(f"\n바꿀 상품 {len(picks)}개 (API 호출 {client.calls}회)")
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
        p["coupang"] = link_info(it, p["coupang"].get("keyword") or p["name"], "size")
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
