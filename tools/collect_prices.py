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
from coupang_api import ApiError, Client, Item, RateLimited, _ids_from_url, blocked_until, product_page_url  # noqa: E402
from fill_ingredients import tokens, unify  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
PRODUCTS = ROOT / "data" / "products.json"
PRICES = ROOT / "data" / "prices.json"
KST = dt.timezone(dt.timedelta(hours=9))
# 오늘 전체 확인이 끝난 뒤에도, 마지막 확인에서 이만큼(시간) 지난 가격은 다시 확인한다 (쿠팡 가격은 하루에도 여러 번 바뀐다).
# 검색 속도는 그대로(1분 30회, tools/coupang_api.py) 두고 하루 총 횟수만 늘어난다.
# 2026-11-30: 상품 상한을 1,500개로 늘리면서 3 → 4시간 (하루 검색량을 비슷하게 유지)
REFRESH_HOURS = float(__import__("os").environ.get("MNBAP_REFRESH_HOURS") or 4)
# 한 번 실행에 새로 만드는 파트너스 링크 수 (판매자 바꾸기 + 링크 점검, 링크 만들기 1분 30개라 100개면 약 4분)
LINKS_PER_RUN = 100
AUTO_LINK_MIN_SCORE = 0.75

PRICES_NOTE = (
    "쿠팡 파트너스 API로 매일 기록한 가격 (tools/collect_prices.py가 자동으로 씀). "
    "products[상품 id] = {h: [[날짜, 가격]] 가격이 바뀐 날만(같은 날 다시 확인하면 그날 값을 바꿈), seen: 마지막 확인 날짜, t: 그 시각(한국), rocket: 로켓배송}"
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


def record(prices: dict, pid: str, date: str, item: Item, how: str | None = None) -> str:
    """오늘 가격을 기록하고 변화를 설명하는 짧은 문자열을 돌려준다.
    how: 쿠팡 검색 결과와 맞춘 방식 (vendor: 연결한 판매 옵션 그대로, item: 같은 옵션의 다른 판매자, product: 상품 번호만).
    vendor 가 아니면 가격이 쿠팡 화면(연결한 판매자)과 다를 수 있어 그 판매 옵션 번호도 함께 남긴다 (m, mv)."""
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
    now = dt.datetime.now(KST)
    if date == now.date().isoformat():
        e["t"] = now.strftime("%H:%M")  # 확인한 시각 (사이트에 'O월 O일 O시 확인'으로 보인다)
    else:
        e.pop("t", None)
    e["rocket"] = item.rocket
    e["via"] = "api"  # 관리자가 직접 확인한 가격은 pull_manual.py 가 "manual" 로 바꾼다
    e.pop("m", None)
    e.pop("mv", None)
    if how and how != "vendor":
        e["m"] = how
        e["mv"] = item.vendor_item_id
    return note


def save_products(doc: dict) -> None:
    PRODUCTS.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


# ---------- 상품 ↔ 쿠팡 옵션 연결 ----------


def grams(name: str) -> set[float]:
    return {float(n) * (1000 if u.lower() == "kg" else 1) for n, u in re.findall(r"(\d+(?:\.\d+)?)\s*(kg|g)(?![a-z])", name, re.I)}


def keep_option_name(old: str | None, new: str) -> str:
    """같은 쿠팡 옵션의 새 이름. 검색 결과 이름에는 용량('…, 12.5kg, 1개')이 빠진 경우가 있어,
    용량이 적힌 이름을 용량 없는 이름으로 바꾸지 않는다 (2026-11-30: 판매자 바꾸기에서 요세라 '12.5kg'이 지워짐 →
    쿠팡 페이지 용량(900g)과 다른지 비교할 수 없게 됨)"""
    if old and grams(old) and not grams(new):
        return old
    return new


def group_query(p: dict) -> str:
    """'브랜드 강아지 사료' 같은 넓은 검색어 (상품명 검색에서 못 찾았을 때만 쓴다)"""
    species = "강아지" if p["category"].startswith("dog") else "고양이"
    kind = {"supplement": "영양제", "treat": "간식", "goods": "용품"}.get(p["category"].rsplit("-", 1)[-1], "사료")
    return f"{p.get('brand') or ''} {species} {kind}".strip()


AUTO_HIDDEN = "쿠팡 검색에서 찾지 못함"


def auto_hidden(p: dict) -> bool:
    """검색에서 못 찾아 판매 확인이 자동으로 숨긴 상품 (관리자가 숨긴 것은 아님)"""
    i = p.get("inactive") or {}
    return bool(i) and not i.get("manual") and i.get("reason") == AUTO_HIDDEN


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


def find_linked(c: dict, items: list[Item]) -> tuple[Item | None, str | None]:
    """연결된 옵션을 검색 결과에서 찾는다. 판매 옵션(vendorItem) → 상품 옵션(item) → 상품 순으로 맞추고, 맞춘 방식을 함께 돌려준다."""
    for key, attr, how in (("vendorItemId", "vendor_item_id", "vendor"), ("itemId", "item_id", "item")):
        if c.get(key):
            hit = next((it for it in items if getattr(it, attr) == str(c[key])), None)
            if hit:
                return hit, how
    # 옵션 번호를 모를 때만 상품 번호로 맞춘다 (옵션이 다르면 용량이 달라 가격이 틀릴 수 있다)
    if not c.get("vendorItemId") and not c.get("itemId"):
        hit = next((it for it in items if it.product_id == str(c.get("productId"))), None)
        return hit, ("product" if hit else None)
    return None, None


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


def checked_at(e: dict | None) -> dt.datetime | None:
    """가격을 마지막으로 확인한 시각 (시각 기록이 없던 예전 값은 그날 0시로 본다)"""
    if not e or not e.get("seen"):
        return None
    return dt.datetime.fromisoformat(f"{e['seen']}T{e.get('t') or '00:00'}").replace(tzinfo=KST)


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

    # 오늘 가격이 확인된 상품인데 자동 숨김(검색에서 못 찾음)으로 남아 있으면 바로 되살린다
    # (판매 확인이 숨긴 뒤 같은 날 다시 찾은 경우. 2026-11-30 챠오츄르 등)
    for p in doc["products"]:
        if auto_hidden(p) and (prices["products"].get(p["id"]) or {}).get("seen") == date:
            p.pop("inactive", None)
            products_changed = True
            stats["revived"] = stats.get("revived", 0) + 1
            print(f"▶ 되살림 {p['id']} 오늘 이미 가격 확인됨: {p['name']}")

    # 검색 한도 때문에 하루 수집을 여러 번(매시간)에 나눠 한다. 오늘 이미 확인한 상품은 건너뛴다.
    state = load_state(date)
    done = set(state["done"])
    # 하루에 다 확인하지 못할 수 있어(검색 한도) 오래 확인하지 않은 상품부터 한다. 그래야 며칠에 걸쳐 모든 상품이 돌아간다
    last_seen = lambda p: (prices["products"].get(p["id"]) or {}).get("seen") or ""  # noqa: E731
    todo = sorted((p for p in doc["products"] if p["id"] not in done), key=last_seen)
    refresh = False
    if todo:
        print(f"오늘 확인할 상품 {len(todo)}개 (이미 확인 {len(done)}개)")
    else:
        # 오늘 전체 확인은 끝남: 판매 중인 상품 중 마지막 확인이 REFRESH_HOURS 넘게 지난 것부터 다시 확인한다
        refresh = True
        cutoff = dt.datetime.now(KST) - dt.timedelta(hours=REFRESH_HOURS)
        oldest = dt.datetime.min.replace(tzinfo=KST)
        missed = state.setdefault("missAt", {})  # 다시 확인 때 쿠팡 검색에 안 나온 시각 (같은 간격으로만 다시 시도)

        def at(p: dict) -> dt.datetime:
            m = missed.get(p["id"])
            return max(checked_at(prices["products"].get(p["id"])) or oldest, dt.datetime.fromisoformat(m) if m else oldest)

        # 검색에서 못 찾아 자동으로 숨긴 상품도 다시 찾는다 (찾으면 바로 되살림). 관리자가 숨긴 상품은 빼고
        todo = sorted((p for p in doc["products"] if (not p.get("inactive") or auto_hidden(p)) and at(p) < cutoff), key=at)
        print(f"오늘 전체 확인은 끝났어요. 마지막 확인에서 {REFRESH_HOURS:g}시간 넘게 지난 가격 {len(todo)}개를 다시 확인합니다.")

    # 묶어서 검색(브랜드+사료로 한 번 검색해 여러 상품 가격 기록)은 2026-11-30 뺐다:
    # 묶음 검색을 처음 쓴 11-28에 가격이 바뀐 비율이 개별 검색보다 높았고(46% 대 27%), 쿠팡 화면 가격과 다르다는 제보가 있었다.
    # 지금 검색 한도(1분 30회)로는 상품마다 개별 검색해도 하루에 충분히 돈다.

    switch: list[tuple[dict, Item, str]] = []  # 링크를 새로 만들 상품 (상품, 쿠팡 옵션, 이유: seller / link)
    try:
        for p in todo:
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

            how: str | None = None
            if c:
                hit, how = find_linked(c, items)
                if how != "vendor" and c.get("name") and c["name"] != keyword:
                    # 연결한 판매 옵션이 안 나왔으면 쿠팡 상품명 그대로 한 번 더 찾아 본다 (다른 판매자 가격보다 연결한 옵션을 먼저)
                    hit2, how2 = find_linked(c, search(c["name"]))
                    if hit2 and (how2 == "vendor" or not hit):
                        hit, how = hit2, how2
                if how != "vendor" and p["name"] not in (keyword, c.get("name")):
                    # 사이트 상품명(용량이 붙은 경우가 많다)으로 한 번 더
                    hit4, how4 = find_linked(c, search(p["name"]))
                    if hit4 and (how4 == "vendor" or not hit):
                        hit, how = hit4, how4
                if how != "vendor" and p.get("brand"):
                    # 검색 결과는 한 번에 10개뿐이라, 같은 브랜드 상품이 많으면 상품명 검색에서 빠질 수 있다.
                    # '브랜드 강아지 사료'로 한 번 더 찾는다 (가격은 연결한 판매 옵션 번호가 같을 때만 그대로 쓴다)
                    # (2026-11-30: 묶음 검색을 뺀 뒤 하림·오리젠·힐스 등 35개가 '검색에서 못 찾음'으로 숨겨짐)
                    hit3, how3 = find_linked(c, search(group_query(p)))
                    if hit3 and (how3 == "vendor" or not hit):
                        hit, how = hit3, how3
                if hit and (c.get("name") != keep_option_name(c.get("name"), hit.name) or not c.get("keyword")):
                    c["name"] = keep_option_name(c.get("name"), hit.name)
                    c["keyword"] = c.get("keyword") or keyword
                    products_changed = True
            else:
                scored = sorted(((name_score(p, it), it) for it in items), key=lambda x: (-x[0], x[1].rank))
                if scored and scored[0][0] >= AUTO_LINK_MIN_SCORE:
                    hit = scored[0][1]
                    p["coupang"] = link_info(hit, keyword, "auto")
                    how = "vendor"
                    products_changed = True
                    stats["linked"] += 1
                    review.append(f"{p['id']}  {p['name']}\n      → {hit.name} (vendorItem {hit.vendor_item_id}, 일치도 {scored[0][0]:.0%})")
                    # 점수가 같은 다른 상품이 있으면 사람이 확인하도록 표시
                    if len(scored) > 1 and scored[1][0] == scored[0][0] and scored[1][1].product_id != hit.product_id:
                        p["coupang"]["check"] = "비슷한 상품이 여럿이라 확인 필요"
                        review[-1] += "  ⚠ 비슷한 후보가 더 있음"

            done.add(p["id"])
            if refresh:
                state["missAt"].pop(p["id"], None)
            if not hit:
                stats["miss"] += 1
                # 못 찾은 이유를 남긴다: 같은 쿠팡 상품이 다른 옵션(용량·맛)으로만 나왔는지, 아예 안 나왔는지
                # (검색 결과에는 상품마다 대표 옵션 하나만 나와서, 연결한 옵션이 대표가 아니면 가격을 볼 수 없다)
                seen_items = cache.get(keyword, []) + (cache.get(c["name"], []) if c and c.get("name") else [])
                kind = "otherOption" if c and any(it.product_id == str(c.get("productId")) for it in seen_items) else "notFound"
                state.setdefault("missKinds", {}).setdefault(kind, [])
                if p["id"] not in state["missKinds"][kind]:
                    state["missKinds"][kind].append(p["id"])
                if refresh:
                    state["missAt"][p["id"]] = dt.datetime.now(KST).isoformat(timespec="minutes")
                print(f"✗ {p['id']} 쿠팡 검색에서 못 찾음: {p['name']} (검색어: {keyword})")
                continue

            if how in ("item", "product"):
                # 검색 결과에 연결한 판매자(vendorItem)가 아니라 같은 옵션의 다른 판매자만 나왔다.
                # 그 가격을 그대로 쓰면 사이트 가격과 링크로 열리는 쿠팡 화면(연결한 판매자) 가격이 달라진다
                # (2026-11-30: 로얄캐닌 치와와 사이트 8,900원 / 쿠팡 화면 12,500원). 링크를 그 판매자로 바꾼 뒤에만 기록한다.
                switch.append((p, hit, "seller"))
                print(f"↔ {p['id']} 연결한 판매자가 검색에 없어 같은 옵션의 다른 판매자({hit.vendor_item_id}, {hit.price:,}원)로 링크를 바꿀 예정: {p['name']}")
                continue
            if (p.get("coupang") or {}).get("linkedBy") == "auto":
                # 가격 수집이 옵션만 연결하고(auto) 링크는 예전 것 그대로인 상품: 링크가 다른 용량 화면으로 열릴 수 있다
                # (2026-11-30: 로얄캐닌 포메라니안 어덜트 사이트 26,000원(1.5kg) / 쿠팡 화면 44,500원). 이 옵션으로 링크를 다시 만든 뒤에만 기록한다.
                switch.append((p, hit, "link"))
                print(f"↔ {p['id']} 링크가 가격을 읽는 옵션({hit.vendor_item_id})과 따로 만들어져 링크를 다시 만들 예정: {p['name']}")
                continue
            if apply_image(p, hit):
                products_changed = True
            if auto_hidden(p):
                p.pop("inactive", None)
                products_changed = True
                stats["revived"] = stats.get("revived", 0) + 1
                print(f"▶ 되살림 {p['id']} 다시 찾음: {p['name']}")
            note = record(prices, p["id"], date, hit, how)
            stats["ok"] += 1
            stats[how or "vendor"] = stats.get(how or "vendor", 0) + 1
            print(f"✓ {p['id']} {hit.price:>9,}원 ({note}) {p['name']}" + ("" if how in (None, "vendor") else f"  [⚠ {how}: 연결한 판매 옵션이 아니라 {hit.vendor_item_id}]"))
    except RateLimited as e:
        print(f"::notice::{e} 여기까지 수집한 값만 저장합니다.")
    except ApiError as e:
        print(f"::error::{e}")
        return 1

    # 판매자 바꾸기: 새 파트너스 링크를 만든 상품만 가격을 기록한다 (못 만들면 이번에는 가격을 기록하지 않는다)
    if switch and not args.dry_run:
        # 한 번에 LINKS_PER_RUN 개까지. 넘는 상품은 오늘 확인 못 한 것으로 두고 다음 실행에서 다시 (가격 없이 '확인함'으로 남으면
        # 판매 확인이 쿠팡에서 사라진 상품으로 오해해 숨길 수 있다)
        for p, _, _ in switch[LINKS_PER_RUN:]:
            done.discard(p["id"])
        switch = switch[:LINKS_PER_RUN]
        try:
            links = client.deeplinks([product_page_url(it) for _, it, _ in switch])
        except ApiError as e:
            print(f"::warning::판매자 바꾸기 링크를 만들지 못해 다음 실행에서 다시 합니다: {e}")
            links = {}
        for p, it, why in switch:
            short = links.get(product_page_url(it))
            if not short or not re.match(r"https://link\.coupang\.com/a/\w+", short):
                # 오늘 확인 못 한 것으로 둔다 (판매 확인이 '쿠팡에서 사라짐'으로 오해해 숨기지 않게, 다음 실행에서 다시)
                done.discard(p["id"])
                continue
            c = p["coupang"]
            p["link"] = short
            # 같은 옵션(용량)이라 용량 정보는 그대로 두고 판매자만 바꾼다
            c.update({"productId": it.product_id, "itemId": it.item_id, "vendorItemId": it.vendor_item_id, "name": keep_option_name(c.get("name"), it.name), "linkedBy": why, "linkedAt": date,
                      "linkFor": it.vendor_item_id})
            products_changed = True
            note = record(prices, p["id"], date, it, "vendor")
            stats["ok"] += 1
            stats["seller"] = stats.get("seller", 0) + 1
            print(f"✓ {p['id']} {it.price:>9,}원 ({note}, {'판매자 바꿈' if why == 'seller' else '링크 다시 만듦'}) {p['name']}")

    # 링크 점검: 링크가 지금 가격을 읽는 쿠팡 옵션(vendorItem)으로 만든 것인지(linkFor) 확인한다.
    # 다르거나 기록이 없으면 그 옵션으로 링크를 다시 만든다 (2026-11-30: 링크와 가격 옵션이 따로 놀아 사이트 가격과 쿠팡 화면 가격이 다른 일).
    # 가격 확인 시각과 관계없이 매 실행 점검하고, 옵션만 연결된(auto) 상품을 먼저 한다.
    room = LINKS_PER_RUN - len(switch)
    if room > 0 and not args.dry_run and not blocked_until():
        fixed_ids = {p["id"] for p, _, _ in switch}
        need = [p for p in doc["products"]
                if not p.get("inactive") and p["id"] not in fixed_ids and (p.get("coupang") or {}).get("vendorItemId")
                and p["coupang"].get("linkFor") != p["coupang"]["vendorItemId"]]
        need.sort(key=lambda p: p["coupang"].get("linkedBy") != "auto")
        batch = need[:room]
        if batch:
            def page_url(c: dict) -> str:
                return product_page_url(Item(str(c.get("productId") or ""), c.get("itemId"), str(c["vendorItemId"]), "", 0, "", "", False, False, None, 0))
            try:
                links = client.deeplinks([page_url(p["coupang"]) for p in batch])
            except ApiError as e:
                print(f"::warning::링크 점검을 다음 실행으로 미룹니다: {e}")
                links = {}
            fixed = 0
            for p in batch:
                c = p["coupang"]
                short = links.get(page_url(c))
                if not short or not re.match(r"https://link\.coupang\.com/a/\w+", short):
                    continue
                p["link"] = short
                c["linkFor"] = c["vendorItemId"]
                if c.get("linkedBy") == "auto":
                    c["linkedBy"], c["linkedAt"] = "link", date  # 링크가 맞춰졌으니 사이트에 가격을 다시 보여 준다
                products_changed = True
                fixed += 1
            state["linkChecked"] = state.get("linkChecked", 0) + fixed
            print(f"링크 점검: {fixed}/{len(batch)}개를 가격을 읽는 옵션으로 다시 만듦 (남은 점검 대상 {len(need) - fixed}개)")

    state["done"] = sorted(done)
    state["complete"] = all(p["id"] in done for p in doc["products"])
    if refresh:
        state["refreshed"] = state.get("refreshed", 0) + stats["ok"]
    if stats.get("revived"):
        state["revived"] = state.get("revived", 0) + stats["revived"]
    print(f"오늘 수집 {'끝' if state['complete'] else '진행 중'}: {len(done)}/{len(doc['products'])}개" + (f" (다시 확인 {stats['ok']}개)" if refresh else ""))

    print(f"\n가격 기록 {stats['ok']}개 (연결한 판매 옵션 그대로 {stats.get('vendor', 0)}, 링크를 새로 만들어 기록 {stats.get('seller', 0)}/{len(switch)}), "
          f"새로 연결 {stats['linked']}개, 못 찾음 {stats['miss']}개, 다시 찾아 되살림 {stats.get('revived', 0)}개 (API 호출 {client.calls}회)")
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
