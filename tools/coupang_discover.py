"""쿠팡에 있는 사료·영양제·간식·용품을 쿠팡 기준으로 찾아 data/products.json 에 등록한다.

  python tools/coupang_discover.py --dry-run          저장하지 않고 등록 후보만 보기
  python tools/coupang_discover.py                     등록
  python tools/coupang_discover.py --max-calls 300     이번에 쓸 검색 API 호출 수 제한

- 검색어: 브랜드별 "○○ 강아지 사료" / "○○ 고양이 사료" (어바웃펫 목록·이미 등록된 상품·쿠팡 전용 브랜드의 브랜드 이름),
  분류 검색어(강아지 건식사료, 고양이 유산균 …), 쿠팡 반려동물 분야 인기 상품.
- 한 번 쓴 검색어는 data/coupang-discover-done.json 에 날짜를 남기고 30일 동안 다시 쓰지 않는다 (매주 실행하면 조금씩 돈다).
- 건식 사료·영양제·간식·용품 단품만 등록한다 (습식·묶음·기획 상품, 의약품, 강아지/고양이를 정할 수 없는 상품은 뺀다).
  간식·용품은 2026-11-27 추가: 간식은 성분표를 아직 채우지 않고(가격 비교), 용품은 가격만 비교한다.
- 같은 쿠팡 상품(다른 용량 옵션 포함)이나 이름이 같은 제품은 한 번만 등록한다. 사이트에서 뺀 상품(coupang-blocked.json)은 다시 넣지 않는다.
- 성분은 여기서 채우지 않는다. 등록 뒤 fill_official.py(브랜드 공식 홈페이지) → fill_ingredients.py(어바웃펫 같은 제품)가 채우고,
  어디에도 없으면 '성분표 준비 중'으로 둔다. 가격 비교는 등록 즉시 된다.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from coupang_api import Client, RateLimited, product_page_url  # noqa: E402
from collect_prices import PRODUCTS, link_info, load_prices, record, save_prices, save_products, today_kst  # noqa: E402
from coupang_add import CATALOG, GOODS_TARGET, MAX_PRODUCTS, MAX_TOTAL, active_count, is_food_name, NOT_CAT, NOT_DOG, NOT_SINGLE, SKIP_CATEGORY, SUPPLEMENT, _words, guess_brand  # noqa: E402
from fill_ingredients import unify  # noqa: E402

DONE = PRODUCTS.parent / "coupang-discover-done.json"
REUSE_DAYS = 30
BEST_CATEGORY = 1029  # 쿠팡 파트너스 분류 번호: 반려동물용품

# 쿠팡 전용 브랜드 (쿠팡에서만 파는 자체 브랜드)
COUPANG_ONLY = ["탐사", "코멧"]

GENERIC = [
    "강아지 건식사료", "고양이 건식사료", "강아지 사료 그레인프리", "고양이 사료 그레인프리", "강아지 사료 대용량", "고양이 사료 대용량",
    "강아지 소프트사료", "퍼피 사료", "키튼 사료", "노령견 사료", "노령묘 사료", "강아지 다이어트 사료", "고양이 다이어트 사료",
    "고양이 헤어볼 사료", "고양이 요로 사료", "강아지 관절 사료", "강아지 피부 사료", "강아지 눈물 사료", "강아지 가수분해 사료",
    "강아지 영양제", "고양이 영양제", "강아지 유산균", "고양이 유산균", "강아지 관절 영양제", "고양이 라이신", "강아지 오메가3",
    "고양이 오메가3", "강아지 눈 영양제", "강아지 피부 영양제", "고양이 신장 영양제", "강아지 종합 영양제", "고양이 종합 영양제",
    "강아지 심장 영양제", "강아지 간 영양제", "고양이 구내염 영양제", "강아지 치아 영양제",
]

# 간식·용품 검색어 (2026-11-27 추가). 강아지/고양이가 이름에 들어가야 분류할 수 있어 종을 붙인다
TREAT_QUERIES = [
    "강아지 간식", "고양이 간식", "고양이 츄르", "고양이 짜먹는 간식", "강아지 져키", "강아지 육포", "강아지 개껌", "강아지 덴탈껌",
    "강아지 동결건조 간식", "고양이 동결건조 간식", "강아지 트릿", "고양이 트릿", "강아지 비스킷", "고양이 스낵", "강아지 노견 간식", "고양이 헤어볼 간식",
]
GOODS_QUERIES = [
    "강아지 배변패드", "고양이 모래", "고양이 화장실", "강아지 장난감", "고양이 장난감", "강아지 노즈워크", "강아지 방석", "고양이 숨숨집",
    "고양이 스크래쳐", "캣타워", "강아지 하네스", "강아지 리드줄", "강아지 샴푸", "고양이 샴푸", "강아지 이동장", "고양이 이동장",
    "강아지 급식기", "고양이 급수기", "고양이 정수기", "강아지 물티슈", "강아지 치약", "강아지 하우스", "강아지 브러쉬", "고양이 브러쉬",
]

# 용품 검색어 2차 (2026-11-30, 용품 비중 늘리기). 1차는 11-28 에 써서 30일 동안 다시 쓰지 않는다
GOODS_QUERIES_2 = [
    "강아지 배변판", "강아지 배변봉투", "강아지 기저귀", "강아지 매너벨트", "고양이 모래 두부", "고양이 모래 벤토나이트", "고양이 모래 카사바",
    "고양이 화장실 후드", "고양이 모래매트", "강아지 공 장난감", "강아지 터그 장난감", "강아지 삑삑이 장난감", "고양이 낚싯대 장난감",
    "고양이 레이저 장난감", "고양이 터널", "고양이 해먹", "고양이 캣휠", "고양이 창문 해먹", "강아지 쿨매트", "강아지 침대", "고양이 방석",
    "강아지 계단", "강아지 슬링백", "강아지 카시트", "강아지 유모차", "강아지 울타리", "강아지 목줄", "강아지 인식표", "고양이 목걸이",
    "강아지 자동줄", "강아지 옷", "강아지 패딩", "강아지 신발", "강아지 넥카라", "고양이 넥카라", "강아지 발톱깎이", "고양이 발톱깎이",
    "강아지 이발기", "강아지 드라이룸", "강아지 귀세정제", "강아지 눈물 세정제", "강아지 탈취제", "고양이 탈취제", "강아지 양치", "강아지 칫솔",
    "강아지 밥그릇", "고양이 밥그릇", "강아지 물병", "고양이 자동급식기", "강아지 사료통", "강아지 노즈워크 담요", "고양이 스크래쳐 하우스",
]

# 용품으로 보는 말 / 간식으로 보는 말 (extension/popup.js 의 GOODS·TREAT 와 같은 기준)
GOODS = re.compile(
    r"배변|패드|모래(?!집|주머니)|화장실|장난감|노즈워크|방석|쿠션|하우스|숨숨집|캣타워|스크래쳐|급식기|급수기|식기|밥그릇|물그릇|정수기|"
    r"샴푸|린스|브러쉬|빗|발톱|미용|치약|칫솔|물티슈|탈취|세정제|목줄|하네스|리드줄|가슴줄|이동장|캐리어|유모차|울타리|안전문|매트|켄넬|의류|넥카라|보관통|스쿱"
)
TREAT = re.compile(r"간식|츄르|져키|저키|육포|트릿|개껌|덴탈껌|껌|비스킷|쿠키|동결건조|사사미|스낵|큐브")
# 의약품은 등록하지 않는다
MEDICAL = re.compile(r"구충|진드기|기생충|심장사상충|의약품|연고|안약|넥스가드|레볼루션|브라벡토|프론트라인|애드보킷")
# 간식·용품의 묶음·기획 상품 (사료용 NOT_SINGLE 은 간식 낱말이 들어 있어 따로 둔다)
BUNDLE = re.compile(r"세트|모음|기획|묶음|증정|사은품|샘플|체험|임박|랜덤|\+")

# 사료·영양제가 아닌 것 (쿠팡 분류가 '반려동물용품'으로 같아서 이름으로 거른다)
NOT_FOOD = re.compile(
    r"모래|패드|샴푸|린스|치약|칫솔|장난감|방석|쿠션|하우스|급식기|급수기|물그릇|밥그릇|식기|물티슈|탈취|세정|클리너|브러쉬|빗|"
    r"리필|노즈워크|배변|기저귀|목줄|하네스|리드줄|의류|옷|스텝|계단|캐리어|이동장|울타리|매트|스크래쳐|숨숨집|"
    r"보관|용기|스쿱|계량|밀폐|디스펜서|자동|분수|필터|미스트|스프레이|연고|붕대|넥카라|귀|이어|눈세정|구강|껌|덴탈|스틱"
)
GENERIC_FIRST = re.compile(r"^(강아지|고양이|애견|반려|대용량|국내산|무료|오늘|프리미엄|전연령|건식|사료|\d)")


def species_of(name: str) -> str | None:
    dog, cat = bool(NOT_CAT.search(name)), bool(NOT_DOG.search(name))
    if dog == cat:  # 둘 다 있거나(공용) 둘 다 없으면 정할 수 없다
        return None
    return "dog" if dog else "cat"


def kind_of(name: str) -> str | None:
    if MEDICAL.search(name):
        return None
    if is_food_name(name):
        return "food"
    if GOODS.search(name):
        return "goods"
    if SUPPLEMENT.search(name):
        return "supplement"
    if TREAT.search(name):
        return "treat"
    if "사료" in name:
        return "food"
    return None


def grams_in(name: str) -> list[float]:
    return [float(n) * (1000 if u.lower() == "kg" else 1) for n, u in re.findall(r"(\d+(?:\.\d+)?)\s*(kg|g)(?![a-z])", name, re.I)]


def classify(item, known: list[str]) -> tuple[str, str] | None:
    """(분류, 브랜드). 등록하지 않을 상품이면 None"""
    name = item.name
    if item.price <= 0 or not re.search(r"반려|애완", item.category or ""):
        return None
    sp, kind = species_of(name), kind_of(name)
    if not sp or not kind:
        return None
    if kind in ("treat", "goods"):
        if BUNDLE.search(name):
            return None
    elif SKIP_CATEGORY.search(item.category or "") or NOT_SINGLE.search(name) or NOT_FOOD.search(name):
        return None
    g = grams_in(name)
    if kind == "food" and g and max(g) <= 200:  # 체험용 소포장·습식
        return None
    brand = guess_brand(name, known)
    if not brand or brand not in known and (GENERIC_FIRST.search(brand) or len(brand) < 2 or re.search(r"[\[\]()]", brand)):
        return None
    return f"{sp}-{kind}", brand


def same_key(category: str, brand: str, name: str) -> tuple:
    """용량·개수·쉼표를 뺀 이름 낱말 묶음: 같은 제품의 다른 쿠팡 상품을 한 번만 등록하려고 쓴다"""
    b = unify(brand).replace(" ", "").lower()
    words = frozenset(w.lower().replace(b, "") for w in _words(name)) - {""}
    return (category, b, words)


def brands_to_search(doc: dict) -> list[str]:
    seen: dict[str, int] = {}
    for p in doc["products"]:
        if p.get("brand"):
            seen[p["brand"]] = seen.get(p["brand"], 0) + 5
    if CATALOG.exists():
        for c in json.loads(CATALOG.read_text(encoding="utf-8")):
            b = (c.get("brand") or "").strip()
            if b and b != "어바웃펫" and not NOT_SINGLE.search(c["name"]):
                seen[b] = seen.get(b, 0) + 1 + int(c.get("reviews") or 0) // 500
    for b in COUPANG_ONLY:
        seen[b] = 10**6
    # 일반 가정에서 많이 먹이는 대중 브랜드를 맨 앞에 (data/brand-priority.json)
    f = PRODUCTS.parent / "brand-priority.json"
    every = json.loads(f.read_text(encoding="utf-8")).get("everyday", []) if f.exists() else []
    rest = [b for b, _ in sorted(seen.items(), key=lambda x: -x[1]) if b not in every]
    order = [*every, *rest]
    # 성분을 구할 수 있는 브랜드를 먼저 찾는다 (2026-12-02 사용자 결정: 사료 목록은 성분이 있는 상품만 보이므로,
    # 성분을 못 구하는 브랜드의 사료를 늘려도 목록에 안 나온다). 검색 횟수는 그대로이고 순서만 바뀐다.
    #   성분을 구할 수 있는 브랜드 = 공식 홈페이지 수집기가 있거나, 이미 등록된 그 브랜드 사료의 절반 이상에 성분 수치가 있는 브랜드
    ok = ingredient_brands(doc)
    return [b for b in order if unify(b).replace(" ", "") in ok] + [b for b in order if unify(b).replace(" ", "") not in ok]


# 공식 홈페이지 수집기가 있는 브랜드 (tools/fill_official.py)
OFFICIAL_BRANDS = {"힐스", "오리젠", "아카나", "네츄럴코어", "하림펫푸드", "로얄캐닌", "now", "브릿"}


def ingredient_brands(doc: dict) -> set[str]:
    total: dict[str, int] = {}
    has: dict[str, int] = {}
    for p in doc["products"]:
        if not str(p.get("category", "")).endswith("-food") or not p.get("brand"):
            continue
        b = unify(p["brand"]).replace(" ", "")
        total[b] = total.get(b, 0) + 1
        if (p.get("nutrition") or {}).get("protein") is not None:
            has[b] = has.get(b, 0) + 1
    good = {b for b, n in total.items() if has.get(b, 0) * 2 >= n}
    return good | {unify(b).replace(" ", "") for b in OFFICIAL_BRANDS}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--max-calls", type=int, default=900, help="이번 실행에서 쓸 검색 API 호출 수 (기본 900, 약 25분)")
    args = ap.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")

    client = Client.from_env()
    if not client:
        print("COUPANG_ACCESS_KEY, COUPANG_SECRET_KEY 환경 변수가 없습니다.")
        return 1

    doc = json.loads(PRODUCTS.read_text(encoding="utf-8"))
    known = sorted({p["brand"] for p in doc["products"] if p.get("brand")} | set(COUPANG_ONLY)
                   | ({(c.get("brand") or "").strip() for c in json.loads(CATALOG.read_text(encoding="utf-8"))} if CATALOG.exists() else set()) - {"", "어바웃펫"})
    taken = {str((p.get("coupang") or {}).get("vendorItemId")) for p in doc["products"]} - {"None"}
    taken_products = {str((p.get("coupang") or {}).get("productId")) for p in doc["products"]} - {"None"}
    blocked = PRODUCTS.parent / "coupang-blocked.json"
    if blocked.exists():
        taken_products |= set(json.loads(blocked.read_text(encoding="utf-8")).get("products", {}))
    keys = {same_key(p["category"], p.get("brand") or "", p["name"]) for p in doc["products"]}

    done: dict[str, str] = json.loads(DONE.read_text(encoding="utf-8")) if DONE.exists() else {}
    cutoff = (dt.date.fromisoformat(today_kst()) - dt.timedelta(days=REUSE_DAYS)).isoformat()
    # 용품을 먼저 찾는다 (2026-11-30 용품 비중 늘리기), 그다음 간식, 사료·영양제
    queries = [q for q in ["@best", *GOODS_QUERIES_2, *GOODS_QUERIES, *TREAT_QUERIES, *GENERIC, *(f"{b} {s} {k}" for b in brands_to_search(doc) for s in ("강아지", "고양이") for k in ("사료",))]
               if done.get(q, "") < cutoff]
    # 영양제 브랜드는 '사료' 검색으로 잘 안 나오므로 영양제가 등록된 브랜드는 영양제로도 찾는다
    supp_brands = sorted({p["brand"] for p in doc["products"] if p.get("brand") and p["category"].endswith("supplement")})
    queries += [q for q in (f"{b} 영양제" for b in supp_brands) if done.get(q, "") < cutoff and q not in queries]
    print(f"검색어 {len(queries)}개 중 최대 {args.max_calls}회 검색합니다.")

    prices = load_prices()
    date = today_kst()
    picks: list[tuple[str, str, str, object]] = []
    added = 0

    def flush() -> None:
        nonlocal added
        if not args.dry_run and picks:
            links = client.deeplinks([product_page_url(it) for *_, it in picks])
            for category, brand, query, it in picks:
                short = links.get(product_page_url(it))
                m = re.match(r"https://link\.coupang\.com/a/(\w+)", short or "")
                if not m:
                    print(f"✗ 링크 만들기 실패: {it.name}")
                    continue
                doc["products"].append({
                    "id": m.group(1),
                    "category": category,
                    "brand": brand,
                    "name": it.name,
                    "link": short,
                    "image": it.image,
                    "imageSource": {"site": "coupang", "id": it.product_id, "name": it.name},
                    # 매일 가격 수집은 이 검색어로 다시 찾는다: 쿠팡 상품명 그대로가 가장 잘 찾힌다
                    "coupang": {**link_info(it, it.name[:50], "discover"), "linkFor": it.vendor_item_id},
                    "nutrition": None,
                    "ingredients": None,
                    "age": None,
                    "origin": None,
                    "note": None,
                })
                record(prices, m.group(1), date, it)
                added += 1
            save_products(doc)
            save_prices(prices)
        picks.clear()
        if not args.dry_run:
            DONE.write_text(json.dumps(done, ensure_ascii=False, indent=0, sort_keys=True) + "\n", encoding="utf-8", newline="\n")

    def counts() -> tuple[int, int]:
        """(용품 수, 그 외 수): 보이는 상품 + 이번에 고른 상품 (등록된 상품은 flush 때 doc 에 들어가고 picks 는 비워진다)"""
        g = active_count(doc, goods=True) + sum(1 for x in picks if x[0].endswith("-goods"))
        o = active_count(doc, goods=False) + sum(1 for x in picks if not x[0].endswith("-goods"))
        return g, o

    try:
        for q in queries:
            # 상한은 보이는 상품 기준. 용품 몫(GOODS_TARGET)은 용품만 쓸 수 있다 (상품 하나 넣을 때마다 다시 센다)
            if sum(counts()) >= MAX_PRODUCTS:
                print(f"\n상품 수 상한({MAX_PRODUCTS}개, 보이는 상품 기준)에 이르러 멈춥니다.")
                break
            if len(doc["products"]) + len(picks) >= MAX_TOTAL:
                print(f"\n숨긴 상품까지 합친 상한({MAX_TOTAL}개, Cloudflare 파일 수 한도)에 이르러 멈춥니다.")
                break
            if client.calls >= args.max_calls:
                print(f"\n호출 {client.calls}회에 이르러 멈춥니다. 남은 검색어는 다음 실행에서 이어서 합니다.")
                break
            items = client.best(BEST_CATEGORY) if q == "@best" else client.search(q)
            done[q] = date
            # 같은 검색 결과 안에서는 용량이 적힌 상품을 먼저 본다 (100g당 가격을 바로 계산할 수 있게)
            items = sorted(items, key=lambda it: (0 if grams_in(it.name) else 1, it.rank))
            for it in items:
                if str(it.vendor_item_id) in taken or str(it.product_id) in taken_products:
                    continue
                c = classify(it, known)
                if not c:
                    continue
                category, brand = c
                goods_now, other_now = counts()
                if goods_now + other_now >= MAX_PRODUCTS or len(doc["products"]) + len(picks) >= MAX_TOTAL:
                    break
                # 용품이 아닌 상품은 '상한 − 용품 몫'까지만 (용품이 몫보다 많아지면 그만큼 더 줄어든다)
                if not category.endswith("-goods") and other_now >= MAX_PRODUCTS - max(GOODS_TARGET, goods_now):
                    continue  # 남은 자리는 용품 몫
                k = same_key(category, brand, it.name)
                if k in keys:
                    continue
                keys.add(k)
                taken.add(str(it.vendor_item_id))
                taken_products.add(str(it.product_id))
                picks.append((category, brand, q, it))
                print(f"＋ [{category}] {brand} | {it.name}  {it.price:,}원  ← {q}")
            if len(picks) >= 20:
                flush()
    except RateLimited as e:
        print(f"\n쿠팡 호출 한도에 걸려 멈춥니다: {e}")
    finally:
        flush()
    print(f"\n{'(미리보기) 후보' if args.dry_run else '등록'} {added if not args.dry_run else '위 목록'}개, API 호출 {client.calls}회")
    return 0


if __name__ == "__main__":
    sys.exit(main())
