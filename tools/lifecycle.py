"""쿠팡에서 찾지 못한 상품 관리 (매일 가격 수집 바로 뒤에 실행).

비교를 다 하고 구매 버튼을 눌렀는데 쿠팡 상품이 안 열리면 안 되므로, 매일 모든 상품을 확인한다.
가격 수집(collect_prices.py)에서 오늘 쿠팡 검색으로 확인되지 않은 상품은:

  1. 같은 제품을 파는 다른 쿠팡 상품이 있으면 그쪽으로 바로 다시 연결한다
     (상품 페이지 주소·성분은 그대로, 구매 링크만 바뀐다. 같은 제품인지는 coupang_add.py 의 엄격한 규칙으로 확인)
  2. 없으면 숨긴다 (목록·검색·비교에서 빠지고, 상품 페이지는 '지금 쿠팡에서 찾을 수 없어요' 안내만 남는다)
  3. 다시 확인되면 자동으로 되살린다
  4. 30일 넘게 숨겨져 있으면 상품을 지운다

  python tools/lifecycle.py --dry-run   할 일만 보기
  python tools/lifecycle.py             적용하고 저장

안전장치: 오늘 가격 수집이 중간에 멈췄으면(오늘 확인한 상품이 절반 미만) 아무것도 하지 않는다.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from coupang_api import ApiError, Client, RateLimited, product_page_url  # noqa: E402
from collect_prices import PRODUCTS, link_info, load_prices, load_state, record, save_prices, save_products, save_state, today_kst  # noqa: E402
from coupang_add import CATALOG_MIN_SCORE, NOT_SINGLE, SKIP_CATEGORY, _base_name, catalog_score  # noqa: E402
from fix_sizes import grams  # noqa: E402
from fill_ingredients import unify  # noqa: E402

import re  # noqa: E402

DELETE_AFTER_DAYS = 30

# 다시 연결할 때 이름에서 무시하는 말 (용량·개수는 따로 지운다). 이 밖의 낱말은 양쪽이 똑같아야 같은 상품으로 본다.
FILLER = set("""
강아지 고양이 반려견 반려묘 반려동물 애견 애묘 독 캣 dog cat 사료 건식사료 건식 습식 강아지사료 고양이사료 애견사료 애묘사료
정품 공식 대용량 용 전연령 전견용 전묘용 개 1개 밥 먹이
""".split())


def words(name: str) -> set[str]:
    """비교용 낱말 묶음: 용량·개수·기호를 지우고, 흔한 말은 뺀다 (괄호 속 '연어' 같은 낱말은 남긴다)"""
    n = unify(name).lower().replace("_", "")
    n = re.sub(r"\d+(?:\.\d+)?\s*(?:kg|g|ml|개입|개|팩|봉|입|p)\b", " ", n)
    n = re.sub(r"[x×*]\s*\d+", " ", n)
    n = re.sub(r"[^0-9a-z가-힣+]+", " ", n)
    return {w for w in n.split() if w and w not in FILLER and not w.isdigit()}


def same_listing(ours: list[str], theirs: str) -> bool:
    """쿠팡 상품명이 우리 이름(또는 등록 때 쓴 검색어)과 용량·개수·흔한 말만 다르면 True"""
    t = words(theirs)
    return any(t and words(o) == t for o in ours if o)


def days_between(a: str, b: str) -> int:
    return (dt.date.fromisoformat(b) - dt.date.fromisoformat(a)).days


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    client = Client.from_env()
    if not client:
        print("::notice::쿠팡 API 키가 없어 건너뜁니다.")
        return 0

    today = today_kst()
    doc = json.loads(PRODUCTS.read_text(encoding="utf-8"))
    prices = load_prices()
    # 오늘 모든 상품의 가격 확인이 끝나야 '쿠팡에서 안 보이는 상품'을 가릴 수 있다 (수집은 매시간 나눠서 한다)
    state = load_state(today)
    if not state.get("complete"):
        print("오늘 가격 수집이 아직 끝나지 않아 판매 확인은 다음에 합니다.")
        return 0
    if state.get("lifecycleDone"):
        print("오늘 판매 확인은 이미 끝났어요.")
        return 0
    checked = set(state.get("checked") or [])
    seen_today = sum(1 for p in doc["products"] if (prices["products"].get(p["id"]) or {}).get("seen") == today)
    if seen_today < len(doc["products"]) / 2:
        print(f"::warning::오늘 확인한 상품이 {seen_today}/{len(doc['products'])}개뿐이라 쿠팡 검색에 문제가 있는 것 같아요. 오늘은 숨기거나 지우지 않습니다.")
        return 0
    out_of_budget = False

    blocked_file = PRODUCTS.parent / "coupang-blocked.json"
    blocked = set(json.loads(blocked_file.read_text(encoding="utf-8")).get("products", {})) if blocked_file.exists() else set()
    taken = {str((p.get("coupang") or {}).get("vendorItemId")) for p in doc["products"]}

    relinks, hidden, revived, removed = [], [], [], []
    keep = []
    for p in doc["products"]:
        seen = (prices["products"].get(p["id"]) or {}).get("seen")
        # 관리자가 직접 숨긴 상품은 건드리지 않는다 (관리자 페이지에서 되살릴 때까지)
        if (p.get("inactive") or {}).get("manual"):
            keep.append(p)
            continue
        if seen == today:
            if p.get("inactive"):
                revived.append(p)
                if not args.dry_run:
                    p.pop("inactive", None)
            keep.append(p)
            continue

        # 오늘 이미 처리했거나, 이번 시간 검색 몫을 다 썼으면 그대로 두고 다음 실행에서 한다
        if p["id"] in checked or out_of_budget:
            keep.append(p)
            continue

        # 오늘 쿠팡에서 확인되지 않음: 같은 제품의 다른 쿠팡 상품을 찾는다
        c = p.get("coupang") or {}
        base = _base_name(p["name"])
        brand = p.get("brand") or ""
        species = "dog" if p["category"].startswith("dog") else "cat"
        found = {}
        # 간식·용품은 같은 제품 판단 기준(종·연령·주원료)이 맞지 않아 다른 쿠팡 상품으로 다시 연결하지 않는다 (숨김만)
        foodlike = p["category"].rsplit("-", 1)[-1] in ("food", "supplement")
        for q in dict.fromkeys(x for x in [c.get("keyword"), base] if x and foodlike):
            try:
                for it in client.search(q[:50]):
                    found.setdefault(str(it.vendor_item_id), it)
            except RateLimited as e:
                print(f"  ({e})")
                out_of_budget = True
                break
            except ApiError as e:
                print(f"  (검색 실패: {e})")
        if out_of_budget:
            keep.append(p)
            continue
        checked.add(p["id"])
        # 이전 100g당 가격 (다른 쿠팡 상품이 지나치게 비싸거나 싸면 다른 상품·재판매로 본다)
        old_g = c.get("grams") or grams(c.get("name")) or grams(p["name"])
        old_h = (prices["products"].get(p["id"]) or {}).get("h") or []
        old_unit = (old_h[-1][1] / old_g) if (old_g and old_h) else None
        cands = []
        for it in found.values():
            vid = str(it.vendor_item_id)
            if vid in taken or it.product_id in blocked or it.price <= 0 or SKIP_CATEGORY.search(it.category or "") or NOT_SINGLE.search(it.name):
                continue
            # 같은 상품인지: 이름이 용량·개수·흔한 말만 다르고, 브랜드·종·연령·주원료 검사(catalog_score)도 통과해야 한다
            if not same_listing([p["name"], c.get("name"), c.get("keyword")], it.name):
                continue
            if catalog_score(base, brand, species, it.name) < CATALOG_MIN_SCORE:
                continue
            g = grams(it.name)
            # 용량이 다르면(10% 넘게, 또는 새 상품 용량을 모르면) 같은 페이지로 잇지 않고 숨긴다 (2026-12-01).
            # 이으면 그 페이지의 리뷰·가격 그래프·100g당 가격이 다른 용량 상품 것이 된다 (예: 1.8kg → 10.9kg, 2개 묶음 → 1개)
            if old_g and (not g or abs(g - old_g) / old_g > 0.1):
                continue
            if old_unit and g and not (0.5 <= (it.price / g) / old_unit <= 2):
                continue
            # 용량이 적힌 상품 → 100g당 싼 상품 순
            cands.append((0, 0 if g else 1, (it.price / g) if g else it.price, it))
        if cands:
            cands.sort(key=lambda x: x[:3])
            it = cands[0][3]
            taken.add(str(it.vendor_item_id))
            relinks.append((p, it))
            keep.append(p)
            continue

        # 대신할 상품도 없음: 숨기고, 오래되면 지운다
        since = (p.get("inactive") or {}).get("since") or seen or today
        if days_between(since, today) >= DELETE_AFTER_DAYS:
            removed.append(p)
            continue
        if not p.get("inactive"):
            hidden.append(p)
            if not args.dry_run:
                p["inactive"] = {"since": since, "reason": "쿠팡 검색에서 찾지 못함"}
        keep.append(p)

    for p, it in relinks:
        print(f"↺ 다시 연결  {p['id']} {p['name'][:40]}\n    → {it.price:,}원 {it.name}")
    for p in hidden:
        print(f"⏸ 숨김      {p['id']} {p['name'][:50]}")
    for p in revived:
        print(f"▶ 되살림    {p['id']} {p['name'][:50]}")
    for p in removed:
        print(f"✗ 삭제      {p['id']} {p['name'][:50]} (30일 넘게 찾지 못함)")
    print(f"\n다시 연결 {len(relinks)}개, 숨김 {len(hidden)}개, 되살림 {len(revived)}개, 삭제 {len(removed)}개 (API 호출 {client.calls}회)")
    if args.dry_run:
        return 0

    if relinks:
        # 작업 마감 시각·호출 한도에 걸리면 다시 연결은 다음 실행으로 미루고, 숨김·되살림 결과는 그대로 저장한다
        # (2026-12-01: 여기서 멈추면 그때까지의 판매 확인 결과가 모두 저장되지 않았음)
        try:
            links = client.deeplinks([product_page_url(it) for _, it in relinks])
        except RateLimited as e:
            print(f"::notice::링크를 만들지 못해 다시 연결 {len(relinks)}개는 다음 실행에서 합니다 ({e})")
            links = {}
            out_of_budget = True
            for p, _ in relinks:
                checked.discard(p["id"])
        for p, it in relinks:
            short = links.get(product_page_url(it))
            if not short:
                continue
            p["link"] = short
            p["coupang"] = {**link_info(it, (p.get("coupang") or {}).get("keyword") or _base_name(p["name"]), "relink"), "linkFor": it.vendor_item_id}
            p["name"] = it.name
            p.pop("inactive", None)
            prices["products"].pop(p["id"], None)  # 다른 쿠팡 상품이라 가격 기록을 새로 시작한다
            record(prices, p["id"], today, it)
    for p in removed:
        prices["products"].pop(p["id"], None)
    doc["products"] = keep
    save_products(doc)
    save_prices(prices)
    state["checked"] = sorted(checked)
    state["lifecycleDone"] = not out_of_budget
    save_state(state)
    if out_of_budget:
        print("::notice::검색 몫을 다 써서 나머지 판매 확인은 다음 실행에서 이어서 합니다.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
