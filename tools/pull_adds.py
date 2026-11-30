"""관리자가 확장 프로그램으로 [멍냥밥에 추가]를 누른 쿠팡 상품을 등록한다 (매시간·[지금 반영] 때 실행).

  python tools/pull_adds.py            https://mnbap.com/api/adds 에서 받아 data/products.json 에 등록
  python tools/pull_adds.py --dry-run  등록할 것만 보기

- 쿠팡 검색 API를 쓰지 않는다. 파트너스 링크만 딥링크 API로 만든다.
- 이미 있는 쿠팡 상품(같은 상품 번호)은 건너뛴다. 관리자가 직접 고른 상품이므로 '사이트에서 뺀 상품' 목록에 있어도 등록한다.
- 어바웃펫 목록 제품을 골라 추가했으면 그 번호(aboutpetId)를 남겨 fill_ingredients.py 가 성분표를 먼저 그 제품에서 찾는다.
- 처리한 요청 번호는 data/adds-applied.json 에 남긴다.
- 새로 등록한 상품이 있으면 GITHUB_OUTPUT 에 added=개수 를 남긴다 (성분 채우기 단계가 이어서 돈다).
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from collect_prices import PRODUCTS, link_info, load_prices, record, save_prices, save_products, today_kst  # noqa: E402
from coupang_add import guess_brand  # noqa: E402
from coupang_api import ApiError, Client, Item, product_page_url  # noqa: E402

import re  # noqa: E402

API = os.environ.get("MNBAP_ADDS_API") or "https://mnbap.com/api/adds"
APPLIED = PRODUCTS.parent / "adds-applied.json"
UA = "MnbapBot/0.1 (admin adds; +https://mnbap.com)"
MAX_PER_RUN = 100  # 한 번 실행에 등록하는 추가 요청 수 (링크 만들기 약 4분)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    token = os.environ.get("MNBAP_ADMIN_TOKEN", "").strip()
    if not token:
        print("::notice::MNBAP_ADMIN_TOKEN 이 없어 관리자 추가 요청을 건너뜁니다.")
        return 0
    try:
        req = urllib.request.Request(API, headers={"User-Agent": UA, "Authorization": f"Bearer {token}"})
        with urllib.request.urlopen(req, timeout=30) as r:
            rows = json.loads(r.read().decode("utf-8")).get("items", [])
    except Exception as e:
        print(f"::warning::추가 요청 목록을 받지 못했어요: {e}")
        return 0

    last = json.loads(APPLIED.read_text(encoding="utf-8")).get("lastId", 0) if APPLIED.exists() else 0
    todo = sorted((r for r in rows if int(r["id"]) > last), key=lambda r: int(r["id"]))
    if not todo:
        print("새 추가 요청이 없어요.")
        return 0
    # 한 번에 100개까지만 (링크 만들기 1분 30개라 약 4분). 많으면 남은 것은 다음 실행에서 이어 한다.
    # 한꺼번에 하다 작업 마감에 걸리면 만든 링크를 모두 버리고 매번 처음부터 다시 만들게 되기 때문
    if len(todo) > MAX_PER_RUN:
        print(f"추가 요청 {len(todo)}개 중 {MAX_PER_RUN}개만 이번에 등록하고, 나머지는 다음 실행에서 이어 합니다.")
        todo = todo[:MAX_PER_RUN]

    doc = json.loads(PRODUCTS.read_text(encoding="utf-8"))
    have = {str((p.get("coupang") or {}).get("productId")) for p in doc["products"]} - {"None"}
    known = sorted({p["brand"] for p in doc["products"] if p.get("brand")})
    picks: list[tuple[dict, Item]] = []
    for r in todo:
        if str(r["productId"]) in have:
            print(f"- 이미 있는 상품이라 건너뜀: {r['title'][:50]}")
            continue
        it = Item(product_id=str(r["productId"]), item_id=r.get("itemId") or None, vendor_item_id=str(r["vendorItemId"]), name=r["title"],
                  price=int(r["price"]), image=r.get("image") or "", url="", rocket=False, free_shipping=False, category=None, rank=0)
        have.add(it.product_id)
        picks.append((r, it))
        print(f"＋ [{r['category']}] {r['title'][:60]}  {it.price:,}원")

    if args.dry_run:
        print(f"\n(미리보기) 등록할 상품 {len(picks)}개")
        return 0

    client = Client.from_env()
    if picks and not client:
        print("::error::쿠팡 API 키가 없어 파트너스 링크를 만들 수 없어요.")
        return 1
    added = 0
    if picks:
        try:
            links = client.deeplinks([product_page_url(it) for _, it in picks])
        except ApiError as e:
            # 쿠팡 API가 막혔거나 실패: 아무것도 등록하지 않고(반영 표시도 하지 않음) 다음 실행에서 다시 한다
            print(f"::warning::쿠팡 링크를 만들지 못해 추가 상품 등록을 다음 실행으로 미룹니다: {e}")
            return 0
        prices = load_prices()
        date = today_kst()
        for r, it in picks:
            short = links.get(product_page_url(it))
            m = re.match(r"https://link\.coupang\.com/a/(\w+)", short or "")
            if not m:
                print(f"✗ 링크 만들기 실패: {it.name}")
                continue
            p = {
                "id": m.group(1),
                "category": r["category"],
                "brand": r.get("brand") or guess_brand(it.name, known),
                "name": it.name,
                "link": short,
                "image": it.image or None,
                "imageSource": {"site": "coupang", "id": it.product_id, "name": it.name},
                "coupang": {**link_info(it, it.name[:50], "admin-add"), "linkFor": it.vendor_item_id},
                "nutrition": None,
                "ingredients": None,
                "age": None,
                "origin": None,
                "note": None,
            }
            if r.get("aboutpetId"):
                p["aboutpetId"] = r["aboutpetId"]
            doc["products"].append(p)
            record(prices, p["id"], date, it)
            prices["products"][p["id"]]["via"] = "manual"
            added += 1
        save_products(doc)
        save_prices(prices)
    APPLIED.write_text(json.dumps({"lastId": max(int(r["id"]) for r in todo), "at": today_kst()}) + "\n", encoding="utf-8", newline="\n")
    print(f"\n{added}개 등록")
    if added and os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as f:
            f.write(f"added={added}\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
