"""관리자가 쿠팡 페이지를 직접 열어 확인한 가격을 가격 기록에 넣는다 (매시간 실행, 쿠팡 API는 쓰지 않는다).

  python tools/pull_manual.py            https://mnbap.com/api/manual-prices 에서 받아 data/prices.json 에 반영
  python tools/pull_manual.py --dry-run  반영할 것만 보기

- 쿠팡 옵션 번호(vendorItemId)가 같은 상품에만 넣는다.
- 같은 날 쿠팡 API 값이 있어도 화면에서 읽은 값을 쓴다 (다르면 API 값을 apiDiff 로 남긴다).
- 오늘 확인한 상품은 오늘 수집 목록에서 '확인함'으로 표시해, 검색 API를 아낀다.
- 품절로 보인 상품은 가격을 넣지 않고 표시만 한다 (판매 확인이 다시 켜지면 그쪽이 처리한다).
"""

from __future__ import annotations

import argparse
import json
import sys
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from collect_prices import PRODUCTS, load_prices, load_state, record, save_prices, save_products, save_state, today_kst  # noqa: E402
from coupang_api import Item  # noqa: E402

API = __import__("os").environ.get("MNBAP_MANUAL_API") or "https://mnbap.com/api/manual-prices"
UA = "MnbapBot/0.1 (price sync; +https://mnbap.com)"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    try:
        with urllib.request.urlopen(urllib.request.Request(API, headers={"User-Agent": UA}), timeout=30) as r:
            rows = json.loads(r.read().decode("utf-8")).get("items", [])
    except Exception as e:  # 서버가 잠시 안 되면 이번에는 건너뛴다
        print(f"::warning::직접 확인한 가격을 받지 못했어요: {e}")
        return 0

    doc = json.loads(PRODUCTS.read_text(encoding="utf-8"))
    by_vid = {str((p.get("coupang") or {}).get("vendorItemId")): p for p in doc["products"] if (p.get("coupang") or {}).get("vendorItemId")}
    prices = load_prices()
    today = today_kst()
    state = load_state(today)
    done = set(state["done"])
    recorded = sold_out = 0
    products_changed = False
    # 이 시각 전에 저장된 값은 쓰지 않는다 (2026-11-27: 쿠팡 와우 회원으로 로그인한 채 읽어 일반 가격과 섞임)
    ignore = PRODUCTS.parent / "manual-ignore.json"
    before = json.loads(ignore.read_text(encoding="utf-8")).get("before", "") if ignore.exists() else ""
    for row in rows:
        if before and str(row.get("readAt") or "") < before:
            continue
        p = by_vid.get(str(row.get("vendorItemId")))
        if not p:
            continue
        date = str(row.get("readDate"))
        e = prices["products"].get(p["id"]) or {}
        if row.get("soldOut"):
            if p["coupang"].get("soldOutAt") != date:
                print(f"⚠ 품절로 보임 {p['id']} {p['name'][:40]} ({date})")
                p["coupang"]["soldOutAt"] = date
                products_changed = True
                sold_out += 1
            if date == today:
                done.add(p["id"])
            continue
        # 같은 날 API 값이 있어도 쿠팡 화면에서 직접 읽은 값을 믿는다 (2026-11-30: API 가격이 쿠팡 화면과 다르다는 제보).
        # 차이를 나중에 살펴볼 수 있게 그날 API 값을 apiDiff 로 남긴다.
        api_same_day = None
        if e.get("seen") == date and (e.get("via") or "api") == "api" and e.get("h"):
            api_same_day = e["h"][-1][1]
        if e.get("seen") and e["seen"] > date:
            continue  # 더 최근 기록이 이미 있다
        price = int(row.get("price") or 0)
        if price <= 0:
            continue
        it = Item(product_id=str(p["coupang"].get("productId") or ""), item_id=p["coupang"].get("itemId"), vendor_item_id=str(row["vendorItemId"]),
                  name=p["coupang"].get("name") or p["name"], price=price, image="", url="", rocket=bool(e.get("rocket")),
                  free_shipping=False, category=None, rank=0)
        if args.dry_run:
            print(f"✓ {p['id']} {price:>9,}원 ({date}, 직접 확인) {p['name'][:40]}")
        else:
            note = record(prices, p["id"], date, it)
            prices["products"][p["id"]]["via"] = "manual"
            if api_same_day and api_same_day != price:
                prices["products"][p["id"]]["apiDiff"] = [date, api_same_day]
                note += f", 같은 날 API {api_same_day:,}원"
            print(f"✓ {p['id']} {price:>9,}원 ({note}, {date} 직접 확인) {p['name'][:40]}")
        if p["coupang"].pop("soldOutAt", None):
            products_changed = True
        if date == today:
            done.add(p["id"])
        recorded += 1

    if not args.dry_run:
        if recorded:
            save_prices(prices)
        if products_changed:
            save_products(doc)
        state["done"] = sorted(done)
        state["complete"] = all(p["id"] in done for p in doc["products"])
        save_state(state)
    print(f"직접 확인한 가격 {recorded}개 반영, 품절 표시 {sold_out}개")
    return 0


if __name__ == "__main__":
    sys.exit(main())
