"""쿠팡 파트너스 API로 상품을 찾아 data/products.json 에 등록한다.

  python tools/coupang_add.py --category dog-food "로얄캐닌 미니 인도어 어덜트" "ANF 6free"
  python tools/coupang_add.py --category cat-food --top 3 "고양이 건식사료"   검색어마다 상위 3개
  python tools/coupang_add.py --category dog-food --dry-run "오리젠"          저장하지 않고 후보만 보기

- 링크는 딥링크 API로 만든 짧은 파트너스 링크(https://link.coupang.com/a/xxxx)를 쓰고, 그 코드가 상품 id가 된다.
- 이미 등록된 쿠팡 옵션은 건너뛴다.
- 오늘 가격도 함께 기록한다.
- 성분표는 등록 후 `python tools/fill_ingredients.py` 로 채운다.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from coupang_api import Client, product_page_url  # noqa: E402
from collect_prices import PRODUCTS, link_info, load_prices, record, save_prices, save_products, today_kst  # noqa: E402

CATEGORIES = ("dog-food", "dog-supplement", "cat-food", "cat-supplement")
# 사료·영양제가 아닌 상품(장난감, 배변패드 등)은 쿠팡 분류 이름으로 거른다
SKIP_CATEGORY = re.compile(r"장난감|패드|모래|하우스|의류|목줄|리드줄|위생|미용|급식기|이동장")


def guess_brand(name: str, known: list[str]) -> str | None:
    flat = name.replace(" ", "")
    for b in sorted(known, key=len, reverse=True):
        if b and b.replace(" ", "") in flat:
            return b
    first = re.sub(r"^\[[^\]]*\]\s*", "", name).split()
    return first[0] if first else None


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--category", required=True, choices=CATEGORIES)
    ap.add_argument("--top", type=int, default=1, help="검색어마다 등록할 상품 수 (기본 1)")
    ap.add_argument("--brand", help="브랜드 이름 (생략하면 상품명에서 추정)")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("keywords", nargs="+")
    args = ap.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")

    client = Client.from_env()
    if not client:
        print("COUPANG_ACCESS_KEY, COUPANG_SECRET_KEY 환경 변수가 없습니다.")
        return 1

    doc = json.loads(PRODUCTS.read_text(encoding="utf-8"))
    taken = {str((p.get("coupang") or {}).get("vendorItemId")) for p in doc["products"]} - {"None"}
    known_brands = sorted({p["brand"] for p in doc["products"] if p.get("brand")})

    picks = []
    for kw in args.keywords:
        items = [it for it in client.search(kw) if it.price > 0 and not SKIP_CATEGORY.search(it.category or "")]
        fresh = [it for it in items if str(it.vendor_item_id) not in taken][: args.top]
        print(f"\n'{kw}' 검색 {len(items)}개 → 등록 후보 {len(fresh)}개")
        for it in fresh:
            print(f"  {it.price:>9,}원 {it.name}  [{it.category}]")
            taken.add(str(it.vendor_item_id))
            picks.append((kw, it))

    if args.dry_run or not picks:
        return 0

    links = client.deeplinks([product_page_url(it) for _, it in picks])
    prices = load_prices()
    date = today_kst()
    added = 0
    for kw, it in picks:
        short = links.get(product_page_url(it))
        m = re.match(r"https://link\.coupang\.com/a/(\w+)", short or "")
        if not m:
            print(f"✗ 링크 만들기 실패: {it.name}")
            continue
        doc["products"].append(
            {
                "id": m.group(1),
                "category": args.category,
                "brand": args.brand or guess_brand(it.name, known_brands),
                "name": it.name,
                "link": short,
                "image": it.image,
                "imageSource": {"site": "coupang", "id": it.product_id, "name": it.name},
                "coupang": link_info(it, kw, "api"),
                "nutrition": None,
                "ingredients": None,
                "age": None,
                "origin": None,
                "note": None,
            }
        )
        record(prices, m.group(1), date, it)
        added += 1

    save_products(doc)
    save_prices(prices)
    print(f"\n{added}개 등록했습니다. 성분표는 `python tools/fill_ingredients.py` 로 채우세요.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
