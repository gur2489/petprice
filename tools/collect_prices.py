"""쿠팡 파트너스 API로 등록 상품의 오늘 가격을 기록한다 (매일 GitHub Actions에서 실행).

쿠팡 API는 '지금 가격'만 알려 주므로, 가격 추이는 이 스크립트가 매일 쌓은 기록으로 만든다.

  python tools/collect_prices.py            수집해서 data/prices.json, data/products.json 저장
  python tools/collect_prices.py --dry-run  저장하지 않고 결과만 출력

키(COUPANG_ACCESS_KEY, COUPANG_SECRET_KEY)가 없으면 아무것도 하지 않고 정상 종료한다.
그래서 키를 GitHub Secrets에 넣기 전에도 매일 작업이 실패 없이 돈다.

상품과 쿠팡 옵션 연결 (products.json 의 coupang 항목):
  1. coupangUrl 에 쿠팡 상품 주소(…/vp/products/123?itemId=…&vendorItemId=…)를 적어 두면 그 옵션으로 연결한다 (가장 정확).
  2. 없으면 상품명으로 검색해서 이름·용량·구성이 맞는 옵션을 자동으로 연결한다 (linkedBy: "auto").
     자동 연결이 틀렸으면 coupang 항목을 지우고 coupangUrl 을 적으면 된다.

가격 기록 형식 (data/prices.json):
  products[상품 id] = {"h": [[날짜, 가격], ...], "seen": 마지막 확인 날짜, "rocket": 로켓배송 여부}
  h 에는 가격이 바뀐 날만 적는다. 바뀌지 않은 날은 seen 만 갱신한다 (파일이 커지지 않게).
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from coupang_api import ApiError, Client, Item, RateLimited, _ids_from_url  # noqa: E402
from fill_ingredients import tokens, unify  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
PRODUCTS = ROOT / "data" / "products.json"
PRICES = ROOT / "data" / "prices.json"
KST = dt.timezone(dt.timedelta(hours=9))
AUTO_LINK_MIN_SCORE = 0.75

PRICES_NOTE = (
    "쿠팡 파트너스 API로 매일 기록한 가격 (tools/collect_prices.py가 자동으로 씀). "
    "products[상품 id] = {h: [[날짜, 가격]] 가격이 바뀐 날만, seen: 마지막 확인 날짜, rocket: 로켓배송}"
)


def today_kst() -> str:
    return dt.datetime.now(KST).date().isoformat()


# ---------- 가격 기록 파일 ----------


def load_prices() -> dict:
    if PRICES.exists():
        return json.loads(PRICES.read_text(encoding="utf-8"))
    return {"_설명": PRICES_NOTE, "updatedAt": None, "products": {}}


def save_prices(doc: dict) -> None:
    # 상품 하나를 한 줄로 써서 매일 커밋의 변경 내용이 작고 읽기 쉽게 한다
    lines = [f"  {json.dumps(k, ensure_ascii=False)}: {json.dumps(v, ensure_ascii=False, separators=(',', ':'))}" for k, v in sorted(doc["products"].items())]
    body = ",\n".join(lines)
    text = (
        "{\n"
        f'"_설명": {json.dumps(doc.get("_설명", PRICES_NOTE), ensure_ascii=False)},\n'
        f'"updatedAt": {json.dumps(doc.get("updatedAt"))},\n'
        '"products": {\n' + body + ("\n" if body else "") + "}\n}\n"
    )
    PRICES.write_text(text, encoding="utf-8", newline="\n")


def record(prices: dict, pid: str, date: str, item: Item) -> str:
    """오늘 가격을 기록하고 변화를 설명하는 짧은 문자열을 돌려준다."""
    e = prices["products"].setdefault(pid, {"h": []})
    h = e["h"]
    note = "첫 기록"
    if h:
        last_date, last_price = h[-1]
        if last_date == date:
            h.pop()  # 같은 날 다시 돌리면 그날 값만 바꾼다
            note = "오늘 다시 확인"
            last_price = h[-1][1] if h else None
        if last_price == item.price:
            note = "변동 없음"
        elif last_price is not None:
            diff = item.price - last_price
            note = f"{'+' if diff > 0 else ''}{diff:,}원"
    if not h or h[-1][1] != item.price:
        h.append([date, item.price])
    e["seen"] = date
    e["rocket"] = item.rocket
    e["via"] = "api"  # 관리자가 직접 확인한 가격은 pull_manual.py 가 "manual" 로 바꾼다
    return note


def save_products(doc: dict) -> None:
    PRODUCTS.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


# ---------- 상품 ↔ 쿠팡 옵션 연결 ----------


def grams(name: str) -> set[float]:
    return {float(n) * (1000 if u.lower() == "kg" else 1) for n, u in re.findall(r"(\d+(?:\.\d+)?)\s*(kg|g)(?![a-z])", name, re.I)}


def is_bundle(name: str) -> bool:
    return bool(re.search(r"\+|증정|세트|기획", name))


def search_keyword(p: dict) -> str:
    c = p.get("coupang") or {}
    if c.get("keyword"):
        return c["keyword"]
    # 괄호 속 문구와 덤 구성은 빼고 본품 이름으로 검색한다
    s = re.sub(r"\[[^\]]*\]|\([^)]*\)", " ", p["name"].split("+")[0])
    return re.sub(r"\s+", " ", s).strip()


def name_score(p: dict, item: Item) -> float:
    """우리 상품명과 쿠팡 검색 결과 이름이 같은 제품인지 (0~1). 브랜드·용량·덤 구성이 다르면 0."""
    hay = unify(item.name).replace(" ", "").lower()
    brand = (p.get("brand") or "").replace(" ", "").lower()
    if brand and unify(brand) not in hay:
        return 0.0
    want_g = grams(p["name"])
    if want_g and not (want_g & grams(item.name)):
        return 0.0
    if is_bundle(p["name"]) != is_bundle(item.name):
        return 0.0
    # "어덜트사료"처럼 붙여 쓴 '사료'는 떼고 비교한다
    want = [w for w in (re.sub(r"(건식|습식)?사료$", "", t) for t in tokens(p["name"])) if w]
    if not want:
        return 0.0
    return sum(1 for t in want if t.lower() in hay) / len(want)


def find_linked(c: dict, items: list[Item]) -> Item | None:
    """연결된 옵션을 검색 결과에서 찾는다. 옵션(vendorItem) → 상품 옵션(item) → 상품 순으로 맞춘다."""
    for key, attr in (("vendorItemId", "vendor_item_id"), ("itemId", "item_id")):
        if c.get(key):
            hit = next((it for it in items if getattr(it, attr) == str(c[key])), None)
            if hit:
                return hit
    # 옵션 번호를 모를 때만 상품 번호로 맞춘다 (옵션이 다르면 용량이 달라 가격이 틀릴 수 있다)
    if not c.get("vendorItemId") and not c.get("itemId"):
        return next((it for it in items if it.product_id == str(c.get("productId"))), None)
    return None


def link_info(item: Item, keyword: str, by: str) -> dict:
    return {
        "productId": item.product_id,
        "itemId": item.item_id,
        "vendorItemId": item.vendor_item_id,
        "name": item.name,
        "keyword": keyword,
        "linkedBy": by,
        "linkedAt": today_kst(),
    }


def apply_image(p: dict, item: Item) -> bool:
    """사진이 없거나 다른 쇼핑몰 사진이면 쿠팡 판매 사진으로 바꾼다."""
    src = (p.get("imageSource") or {}).get("site")
    if item.image and (not p.get("image") or (src and src != "coupang")):
        p["image"] = item.image
        p["imageSource"] = {"site": "coupang", "id": item.product_id, "name": item.name}
        return True
    return False


# ---------- 묶어서 검색 ----------

GROUPS = PRODUCTS.parent / "collect-groups.json"
GROUP_MIN = 3  # 아직 확인하지 않은 우리 상품이 이만큼 이상 모인 묶음만 검색한다


def group_query(p: dict) -> str:
    species = "강아지" if p["category"].startswith("dog") else "고양이"
    kind = {"supplement": "영양제", "treat": "간식", "goods": "용품"}.get(p["category"].rsplit("-", 1)[-1], "사료")
    return f"{p['brand']} {species} {kind}"


def group_worth(last: dict | None, date: str) -> bool:
    """오늘 이미 했거나, 최근에 해 봤는데 우리 상품이 하나도 안 나온 묶음(7일 안)은 건너뛴다"""
    if not last:
        return True
    if last.get("at") == date:
        return False
    if last.get("hits", 0) == 0:
        return (dt.date.fromisoformat(date) - dt.date.fromisoformat(last["at"])).days >= 7
    return True


def load_groups() -> dict:
    try:
        return json.loads(GROUPS.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def save_groups(g: dict) -> None:
    GROUPS.write_text(json.dumps(g, ensure_ascii=False, indent=0, sort_keys=True) + "\n", encoding="utf-8", newline="\n")


# ---------- 하루 수집 상태 (여러 번에 나눠 수집) ----------

STATE = PRODUCTS.parent / "collect-state.json"


def load_state(date: str) -> dict:
    """오늘 확인을 마친 상품 id. 날짜가 바뀌면 새로 시작한다.
    complete: 오늘 모든 상품을 확인함 → 판매 확인(lifecycle)·용량 채우기·새 상품 찾기를 해도 된다."""
    try:
        s = json.loads(STATE.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        s = {}
    if s.get("date") != date:
        s = {"date": date, "done": [], "complete": False, "after": []}
    return s


def save_state(s: dict) -> None:
    STATE.write_text(json.dumps(s, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")


def collected_today() -> bool:
    return load_state(today_kst()).get("complete", False)


# ---------- 실행 ----------


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")

    client = Client.from_env()
    if not client:
        print("::notice::쿠팡 API 키(COUPANG_ACCESS_KEY, COUPANG_SECRET_KEY)가 아직 없어 가격 수집을 건너뜁니다.")
        return 0

    doc = json.loads(PRODUCTS.read_text(encoding="utf-8"))
    prices = load_prices()
    date = today_kst()
    cache: dict[str, list[Item]] = {}
    products_changed = False
    stats = {"ok": 0, "linked": 0, "miss": 0}
    review: list[str] = []

    def search(keyword: str) -> list[Item]:
        if keyword not in cache:
            try:
                cache[keyword] = client.search(keyword)
            except RateLimited:
                raise
            except ApiError as e:  # 한 상품의 검색 오류로 전체 수집이 멈추지 않게 그 검색만 건너뛴다
                print(f"  (검색 실패, 건너뜀: {keyword[:30]} - {e})")
                cache[keyword] = []
        return cache[keyword]

    # 검색 한도 때문에 하루 수집을 여러 번(매시간)에 나눠 한다. 오늘 이미 확인한 상품은 건너뛴다.
    state = load_state(date)
    done = set(state["done"])
    # 하루에 다 확인하지 못할 수 있어(검색 한도) 오래 확인하지 않은 상품부터 한다. 그래야 며칠에 걸쳐 모든 상품이 돌아간다
    last_seen = lambda p: (prices["products"].get(p["id"]) or {}).get("seen") or ""  # noqa: E731
    todo = sorted((p for p in doc["products"] if p["id"] not in done), key=last_seen)
    print(f"오늘 확인할 상품 {len(todo)}개 (이미 확인 {len(done)}개)")

    # 묶어서 검색: 검색 한 번에 결과가 10개 오므로 "브랜드 + 강아지/고양이 + 사료/영양제"로 먼저 찾아,
    # 결과에 나온 우리 상품(같은 쿠팡 옵션)의 가격을 한꺼번에 기록한다. 검색 횟수를 아끼려는 것.
    groups_log = load_groups()
    by_group: dict[str, list[dict]] = {}
    for p in todo:
        if (p.get("coupang") or {}).get("vendorItemId") and p.get("brand") and not p.get("coupangUrl"):
            by_group.setdefault(group_query(p), []).append(p)
    stop = False
    for q, members in sorted(by_group.items(), key=lambda x: -len(x[1])):
        if len(members) < GROUP_MIN or not group_worth(groups_log.get(q), date):
            continue
        try:
            items = client.search(q)
        except RateLimited as e:
            print(f"::notice::{e} 여기까지 수집한 값만 저장합니다.")
            stop = True
            break
        except ApiError as e:
            print(f"  (묶음 검색 실패: {q} - {e})")
            continue
        hits = 0
        for p in members:
            hit = find_linked(p["coupang"], items)
            if hit:
                if apply_image(p, hit):
                    products_changed = True
                note = record(prices, p["id"], date, hit)
                done.add(p["id"])
                hits += 1
                stats["ok"] += 1
                print(f"✓ {p['id']} {hit.price:>9,}원 ({note}) {p['name']}  [묶음: {q}]")
        groups_log[q] = {"at": date, "hits": hits}
        print(f"  묶음 검색 '{q}': 우리 상품 {len(members)}개 중 {hits}개 확인")
    todo = [p for p in todo if p["id"] not in done]

    try:
        for p in ([] if stop else todo):
            c = p.get("coupang")
            # coupangUrl 이 적혀 있으면 그 옵션이 정답이다
            if p.get("coupangUrl"):
                pid, item_id, vid = _ids_from_url(p["coupangUrl"])
                if pid and (not c or c.get("vendorItemId") != vid or c.get("productId") != pid):
                    c = p["coupang"] = {"productId": pid, "itemId": item_id, "vendorItemId": vid, "keyword": (c or {}).get("keyword"), "linkedBy": "url", "linkedAt": date}
                    products_changed = True

            keyword = search_keyword(p)
            items = search(keyword)
            hit: Item | None = None

            if c:
                hit = find_linked(c, items)
                if not hit and c.get("name") and c["name"] != keyword:
                    hit = find_linked(c, search(c["name"]))  # 쿠팡 상품명 그대로 한 번 더 찾아 본다
                if hit and (c.get("name") != hit.name or not c.get("keyword")):
                    c["name"] = hit.name
                    c["keyword"] = c.get("keyword") or keyword
                    products_changed = True
            else:
                scored = sorted(((name_score(p, it), it) for it in items), key=lambda x: (-x[0], x[1].rank))
                if scored and scored[0][0] >= AUTO_LINK_MIN_SCORE:
                    hit = scored[0][1]
                    p["coupang"] = link_info(hit, keyword, "auto")
                    products_changed = True
                    stats["linked"] += 1
                    review.append(f"{p['id']}  {p['name']}\n      → {hit.name} (vendorItem {hit.vendor_item_id}, 일치도 {scored[0][0]:.0%})")
                    # 점수가 같은 다른 상품이 있으면 사람이 확인하도록 표시
                    if len(scored) > 1 and scored[1][0] == scored[0][0] and scored[1][1].product_id != hit.product_id:
                        p["coupang"]["check"] = "비슷한 상품이 여럿이라 확인 필요"
                        review[-1] += "  ⚠ 비슷한 후보가 더 있음"

            done.add(p["id"])
            if not hit:
                stats["miss"] += 1
                print(f"✗ {p['id']} 쿠팡 검색에서 못 찾음: {p['name']} (검색어: {keyword})")
                continue

            if apply_image(p, hit):
                products_changed = True
            note = record(prices, p["id"], date, hit)
            stats["ok"] += 1
            print(f"✓ {p['id']} {hit.price:>9,}원 ({note}) {p['name']}")
    except RateLimited as e:
        print(f"::notice::{e} 여기까지 수집한 값만 저장합니다.")
    except ApiError as e:
        print(f"::error::{e}")
        return 1

    if not args.dry_run:
        save_groups(groups_log)
    state["done"] = sorted(done)
    state["complete"] = all(p["id"] in done for p in doc["products"])
    print(f"오늘 수집 {'끝' if state['complete'] else '진행 중'}: {len(done)}/{len(doc['products'])}개")

    print(f"\n가격 기록 {stats['ok']}개, 새로 연결 {stats['linked']}개, 못 찾음 {stats['miss']}개 (API 호출 {client.calls}회)")
    if review:
        print("\n자동 연결 (틀렸으면 products.json 의 coupang 항목을 지우고 coupangUrl 을 적어 주세요):")
        for r in review:
            print("  " + r)

    if args.dry_run:
        return 0
    if stats["ok"]:
        prices["updatedAt"] = dt.datetime.now(KST).isoformat(timespec="minutes")
        save_prices(prices)
    if products_changed:
        save_products(doc)
    save_state(state)
    return 0


if __name__ == "__main__":
    sys.exit(main())
