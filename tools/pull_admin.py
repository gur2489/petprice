"""관리자 페이지에서 저장한 상품 수정 요청을 상품 데이터에 반영한다 (매일 가격 수집 전에 실행).

  python tools/pull_admin.py            https://mnbap.com/api/admin/edits 에서 받아 data/ 에 반영
  python tools/pull_admin.py --dry-run  반영할 것만 보기

요청은 번호 순서대로 적용한다 (같은 상품에 숨김 → 되살림이면 되살림이 남는다). 몇 번까지 적용했는지
data/admin-applied.json 에 남겨, 관리자 페이지가 '반영됨/반영 대기'를 보여 준다.

  hide        숨김 (매일 판매 확인이 되살리지 않는다)
  show        되살림
  block       사이트에서 빼고 다시 등록하지 않음 (data/coupang-blocked.json)
  rename      상품명
  grams       총 중량(g) → 100g당 가격 계산에 쓴다
  coupangUrl  이 쿠팡 상품 주소로 다시 연결 (파트너스 링크도 새로 만든다)
  note        관리자 메모
  priceOk     가격 이상으로 숨긴 가격을 관리자가 쿠팡에서 확인함 (그 가격일 때만 다시 보인다)
  ingredientOk     성분 출처가 같은 제품이 맞음 → 성분 보류 해제
  ingredientClear  성분 출처가 다른 제품 → 성분을 지우고 자동으로 다시 채우지 않음
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from collect_prices import PRODUCTS, load_prices, save_prices, save_products, today_kst  # noqa: E402

API = __import__("os").environ.get("MNBAP_EDITS_API", "https://mnbap.com/api/admin/edits")  # 로컬 시험용으로 바꿀 수 있다
UA = "MnbapBot/0.1 (admin sync; +https://mnbap.com)"
APPLIED = PRODUCTS.parent / "admin-applied.json"
BLOCKED = PRODUCTS.parent / "coupang-blocked.json"
MAX_RELINK = 100  # 한 번 실행에 다시 연결하는 쿠팡 주소 수


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    token = __import__("os").environ.get("MNBAP_ADMIN_TOKEN", "").strip()
    if not token:
        print("::warning::MNBAP_ADMIN_TOKEN 이 없어 관리자 수정 요청을 받지 못했어요.")
        return 0
    try:
        req = urllib.request.Request(API, headers={"User-Agent": UA, "Authorization": f"Bearer {token}"})
        with urllib.request.urlopen(req, timeout=30) as r:
            edits = json.loads(r.read().decode("utf-8")).get("items", [])
    except Exception as e:
        print(f"::warning::관리자 수정 요청을 받지 못했어요: {e}")
        return 0
    applied = json.loads(APPLIED.read_text(encoding="utf-8")).get("lastId", 0) if APPLIED.exists() else 0
    todo = [e for e in edits if int(e["id"]) > applied]
    if not todo:
        print("새 관리자 수정 요청 없음")
        return 0

    doc = json.loads(PRODUCTS.read_text(encoding="utf-8"))
    prices = load_prices()
    blocked = json.loads(BLOCKED.read_text(encoding="utf-8")) if BLOCKED.exists() else {"products": {}}
    by_id = {p["id"]: p for p in doc["products"]}
    relink: list[tuple[dict, str]] = []
    relink_ids: list[int] = []
    applied_to = max(int(e["id"]) for e in todo)
    for e in todo:
        p = by_id.get(e["productId"])
        act, val = e["action"], e.get("value")
        if not p:
            print(f"  (상품 없음, 건너뜀) #{e['id']} {e['productId']} {act}")
            continue
        print(f"#{e['id']} {act:<10} {p['id']} {p['name'][:40]}" + (f" → {val}" if val else ""))
        c = p.setdefault("coupang", {}) if p.get("coupang") is not None else None
        if act == "hide":
            p["inactive"] = {"since": today_kst(), "reason": "관리자 숨김", "manual": True}
        elif act == "show":
            p.pop("inactive", None)
        elif act == "block":
            pid = (p.get("coupang") or {}).get("productId")
            if pid:
                blocked.setdefault("products", {})[str(pid)] = p["name"]
            doc["products"] = [x for x in doc["products"] if x["id"] != p["id"]]
            by_id.pop(p["id"], None)
            prices["products"].pop(p["id"], None)
        elif act == "rename" and val:
            p["name"] = val
        elif act == "grams" and val and c is not None:
            c["grams"] = int(val)
            c["gramsSource"] = "admin"
        elif act == "coupangUrl" and val:
            relink.append((p, val))
            relink_ids.append(int(e["id"]))
        elif act == "ingredientOk":
            p.pop("ingredientHold", None)
        elif act == "ingredientClear":
            for k in ("nutrition", "ingredients", "age", "origin", "note"):
                p[k] = None
            for k in ("ingredientSource", "nutritionSource", "ingredientsEn", "nutritionDm", "kcal", "ingredientHold"):
                p.pop(k, None)
            p["ingredientBlocked"] = True
        elif act == "priceOk" and val and str(val).isdigit():
            p["priceOk"] = int(val)
        elif act == "note":
            if val:
                p["adminNote"] = val
            else:
                p.pop("adminNote", None)

    if args.dry_run:
        return 0

    # 쿠팡 주소로 다시 연결: 파트너스 링크를 새로 만들고, 다음 가격 수집이 그 옵션으로 연결한다 (coupangUrl)
    # 한 번에 100개까지만 (링크 만들기 1분 30개라 약 4분). 넘으면 101번째 요청부터는 다음 실행에서 다시 한다
    # (그 뒤 요청들도 다시 처리되지만 숨김·이름 같은 수정은 같은 결과라 괜찮다)
    if len(relink) > MAX_RELINK:
        print(f"쿠팡 주소 다시 연결 {len(relink)}건 중 {MAX_RELINK}건만 이번에 하고 나머지는 다음 실행에서 합니다.")
        applied_to = min(applied_to, relink_ids[MAX_RELINK] - 1)
        relink, relink_ids = relink[:MAX_RELINK], relink_ids[:MAX_RELINK]
    if relink:
        from coupang_api import ApiError, Client, _ids_from_url

        client = Client.from_env()
        try:
            links = client.deeplinks([u for _, u in relink]) if client else {}
        except ApiError as e:
            # 쿠팡 API가 막혔거나 실패: 다른 수정은 반영하고, 주소 다시 연결부터는 다음 실행에서 다시 한다
            # (그 뒤 요청들도 다시 처리되지만 숨김·이름 같은 수정은 같은 결과라 괜찮다)
            print(f"::warning::쿠팡 링크를 만들지 못해 주소 다시 연결은 다음 실행으로 미룹니다: {e}")
            links, applied_to = {}, min(relink_ids) - 1
        if client and links:
            for p, u in relink:
                short = links.get(u)
                if not short or not re.match(r"https://link\.coupang\.com/a/\w+", short):
                    print(f"  ✗ 링크를 만들지 못함: {u}")
                    continue
                pid, item_id, vid = _ids_from_url(u)
                p["link"] = short
                p["coupangUrl"] = u
                p["coupang"] = {"productId": pid, "itemId": item_id, "vendorItemId": vid, "keyword": (p.get("coupang") or {}).get("keyword"), "linkedBy": "admin", "linkedAt": today_kst(), "linkFor": vid}
                prices["products"].pop(p["id"], None)  # 다른 쿠팡 상품이라 가격 기록을 새로 시작한다
        elif not client:
            print("::warning::쿠팡 API 키가 없어 쿠팡 주소 다시 연결은 건너뜁니다.")

    save_products(doc)
    save_prices(prices)
    BLOCKED.write_text(json.dumps(blocked, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
    APPLIED.write_text(json.dumps({"lastId": applied_to, "at": today_kst()}) + "\n", encoding="utf-8", newline="\n")
    print(f"관리자 수정 {len(todo)}건 반영")
    return 0


if __name__ == "__main__":
    sys.exit(main())
