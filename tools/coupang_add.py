"""쿠팡 파트너스 API로 상품을 찾아 data/products.json 에 등록한다.

  python tools/coupang_add.py --category dog-food "로얄캐닌 미니 인도어 어덜트" "ANF 6free"
  python tools/coupang_add.py --category cat-food --top 3 "고양이 건식사료"   검색어마다 상위 3개
  python tools/coupang_add.py --category dog-food --dry-run "오리젠"          저장하지 않고 후보만 보기
  python tools/coupang_add.py --file data/coupang-keywords.json             검색어 목록 파일로 한 번에 (이미 쓴 검색어는 건너뜀)
  python tools/coupang_add.py --catalog --limit 100 --dry-run               성분표 목록(어바웃펫 캐시)의 인기 제품을 쿠팡에서 찾기

- --catalog: fill_ingredients.py 가 만든 어바웃펫 상품 목록 캐시(.cache/aboutpet_catalog.json)에서 건식 사료·영양제를
  리뷰 많은 순으로 골라 쿠팡에서 검색하고, 브랜드·강아지/고양이·연령 단어가 맞고 이름이 거의 같은 상품만 등록한다.
  성분표가 있는 제품에서 출발하므로 등록 뒤 fill_ingredients.py 로 성분표가 거의 다 채워진다. 이미 시도한 제품은 건너뛴다.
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
from coupang_api import Client, RateLimited, product_page_url  # noqa: E402
from collect_prices import PRODUCTS, link_info, load_prices, record, save_prices, save_products, today_kst  # noqa: E402
from fill_ingredients import unify  # noqa: E402

CATEGORIES = ("dog-food", "dog-supplement", "cat-food", "cat-supplement", "dog-treat", "cat-treat", "dog-goods", "cat-goods")
# 성분표가 있는 분류 (성분 채우기·용량 찾기·같은 제품 다시 연결은 이 분류만 한다)
FOODLIKE = ("food", "supplement")


def is_foodlike(category: str) -> bool:
    return category.rsplit("-", 1)[-1] in FOODLIKE
# 사료·영양제가 아닌 상품(장난감, 배변패드 등)은 쿠팡 분류 이름으로 거른다
SKIP_CATEGORY = re.compile(r"장난감|패드|모래|하우스|의류|목줄|리드줄|위생|미용|급식기|이동장")


# ---------- --catalog: 성분표 목록에서 출발 ----------

CATALOG = PRODUCTS.parent.parent / ".cache" / "aboutpet_catalog.json"
TRIED = PRODUCTS.parent / "coupang-catalog-tried.json"  # 쿠팡에서 못 찾았거나 뺀 목록 제품 (다음에 건너뜀, 매주 자동 등록이 이어서 쓴다)
# 건식 사료·영양제가 아닌 것(캔·간식 등)과 묶음·기획 상품은 뺀다 (목록 이름과 쿠팡 이름 모두에 적용)
NOT_SINGLE = re.compile(r"캔|파우치|습식|그레이비|스튜|무스|수프|레토르트|화식|동결|트릿|간식|츄르|져키|육포|껌|모음|BEST|샘플|체험|세트|기획|묶음|증정|사은품|선물|판매자|임박|팬시피스트|시저|웨루바|퓨레|파테|엑설런스|주식|덴탈후레쉬|덴탈바이트|시그니쳐 셀렉트|\+", re.I)
SUPPLEMENT = re.compile(r"영양제|유산균|오메가|츄어블|캡슐|파우더|타블렛|태블릿|라이신|루테인|프로바이오틱스")
# 이름에 '사료'가 있으면 기능(유산균·장건강·피부/배변 등)이 적혀 있어도 사료다 (2026-11-30: '후새 유산균 면역력 사료',
# '울애기쌩쌩 … 사료 (피부/관절/면역/배변)'가 영양제·용품으로 잘못 들어감). 영양제·간식·동결건조·사료 용품은 예외
NOT_FOOD_FIRST = re.compile(r"영양제|보조제|간식|트릿|동결건조|급식기|보관통|그릇|스쿱|계량|사료\s*(?:통|그릇|보관|매트|급식)")


def is_food_name(name: str) -> bool:
    return "사료" in name and not NOT_FOOD_FIRST.search(name)
NOISE = re.compile(r"모아보기|리뉴얼|단독|특가|정품|신제품|NEW", re.I)
NOT_DOG = re.compile(r"고양이|반려묘|캣|\bcat\b|키튼", re.I)
NOT_CAT = re.compile(r"강아지|반려견|애견|\b독\b|\bdog\b|퍼피", re.I)
# 이름에 없는데 쿠팡 쪽에만 있으면 다른 제품으로 본다
STAGE = ("퍼피", "키튼", "시니어", "노령", "라지브리드", "라이트", "7+", "11+", "12+")
PROTEIN = re.compile(r"소고기|비프|연어|닭고기|치킨|양고기|램|오리(?!지|젠)|덕|칠면조|터키|사슴|캥거루|돼지|토끼|청어|참치|흰살생선|대구|고등어|트라이프|밀웜|곤충|인섹트")
SAME_PROTEIN = {"비프": "소고기", "치킨": "닭고기", "램": "양고기", "덕": "오리", "터키": "칠면조", "인섹트": "곤충"}


def proteins(flat: str) -> set[str]:
    return {SAME_PROTEIN.get(m, m) for m in PROTEIN.findall(flat)}
FILLER = set("강아지 고양이 반려견 반려묘 반려견용 반려묘용 애견 독 캣 dog cat 사료 건식사료 건식 기능성 1개 정품 공식 용 및".split())


def _base_name(name: str) -> str:
    s = re.sub(r"\[[^\]]*\]|\([^)]*\)", " ", unify(name))
    s = re.sub(r"\d+(?:\.\d+)?\s*(?:kg|g|ml|개입|개|p)\b", " ", s, flags=re.I)
    s = NOISE.sub(" ", s)
    return re.sub(r"\s+", " ", s).strip()


def _words(name: str) -> list[str]:
    s = re.sub(r"[,/·&]", " ", _base_name(name))
    return [w for w in (re.sub(r"(건식|습식)?사료$", "", t) for t in s.split()) if w and w.lower() not in FILLER]


def catalog_jobs(tried: set[str]) -> list[tuple[str, str, str, dict]]:
    """(분류, 검색어, 브랜드, 목록 항목). 리뷰 많은 순, 같은 이름은 하나만."""
    catalog = json.loads(CATALOG.read_text(encoding="utf-8"))
    # 일반 가정에서 많이 먹이는 대중 브랜드 먼저, 그 안에서는 리뷰 많은 순 (data/brand-priority.json)
    f = PRODUCTS.parent / "brand-priority.json"
    every = json.loads(f.read_text(encoding="utf-8")).get("everyday", []) if f.exists() else []
    seen, jobs = set(), []
    for c in sorted(catalog, key=lambda x: (0 if (x.get("brand") or "").strip() in every else 1, -x["reviews"])):
        brand = (c.get("brand") or "").strip()
        base = _base_name(c["name"])
        if NOT_SINGLE.search(c["name"]) or not brand or unify(brand).replace(" ", "") not in base.replace(" ", ""):
            continue
        key = (c["species"], base.replace(" ", "").lower())
        if key in seen or c["id"] in tried:
            continue
        seen.add(key)
        kind = "supplement" if SUPPLEMENT.search(c["name"]) and not is_food_name(c["name"]) else "food"
        jobs.append((f"{c['species']}-{kind}", base, brand, c))
    return jobs


def catalog_score(base: str, brand: str, species: str, item_name: str) -> float:
    """목록 제품과 쿠팡 상품이 같은 제품인지 (0~1). 브랜드·종·연령 단어가 어긋나거나 묶음이면 0."""
    hay = unify(item_name).replace(" ", "").lower()
    if unify(brand).replace(" ", "").lower() not in hay or NOT_SINGLE.search(item_name):
        return 0.0
    if (NOT_DOG if species == "dog" else NOT_CAT).search(item_name):
        return 0.0
    # 한 봉이 200g 이하면 습식·간식이다 (건식 사료 체험용 소포장은 다른 옵션으로 찾는다)
    g = [float(n) * (1000 if u.lower() == "kg" else 1) for n, u in re.findall(r"(\d+(?:\.\d+)?)\s*(kg|g)(?![a-z])", item_name, re.I)]
    if g and max(g) <= 200 and not SUPPLEMENT.search(base):
        return 0.0
    flat = base.replace(" ", "").lower()
    if any(s.lower() in hay and s.lower() not in flat for s in STAGE):
        return 0.0
    # 주원료(연어·소고기 등)가 한쪽에만 있으면 같은 라인의 다른 맛이다
    if proteins(flat) and proteins(flat) != proteins(hay):
        return 0.0
    b = unify(brand).replace(" ", "").lower()
    want = _words(base)
    # 쿠팡 이름에서 브랜드를 뺀 단어 (예: '하림펫푸드밥이보약 강아지 기능성 사료'처럼 브랜드뿐인 이름은 어느 제품인지 모른다)
    got = [w for w in (t.lower().replace(b, "") for t in _words(item_name)) if w]
    if not want or not got:
        return 0.0
    fwd = sum(1 for t in want if t.lower() in hay) / len(want)  # 목록 이름 단어가 쿠팡 이름에 있는 비율
    rev = sum(1 for t in got if t in flat) / len(got)  # 쿠팡 이름 단어가 목록 이름에 있는 비율
    # 한쪽이 설명을 더 붙인 경우(예: '변냄새 감소')가 많아서 둘 중 하나만 높아도 되지만 다른 쪽도 절반은 넘어야 한다
    return max(fwd, rev) if min(fwd, rev) >= 0.5 else 0.0


def short_query(base: str, brand: str) -> str | None:
    """긴 목록 이름으로 못 찾았을 때 쓸 짧은 검색어: 브랜드 + 앞쪽 핵심 단어 2개"""
    rest = [w for w in _words(base) if unify(brand).replace(" ", "") not in w]
    q = " ".join([brand, *rest[:2]])
    return q if q != base else None


CATALOG_MIN_SCORE = 0.8
# 상품 수 상한: 사이트에 보이는 상품(숨김 제외) 기준 (2026-11-30 1,000 → 1,500, 2026-12-08 → 2,300, 사용자 결정).
# 근거: 검색은 1분 30회로 묶여 있어(쿠팡 한도 50회) 상품이 늘면 작업 시간만 는다. 2026-12-07 실측: 판매 중 1,462개일 때
# 하루 API 호출 약 8,400회, 자정 전체 수집 약 80분. 2,300개면 하루 약 1.4만 회, 전체 수집 약 2시간 (쿠팡의 하루 한도 유무는 알 수 없음)
MAX_PRODUCTS = int(__import__("os").environ.get("MNBAP_MAX_PRODUCTS") or 2300)
# 숨긴 상품까지 합친 전체 상한. 숨긴 상품도 안내 페이지가 남고(30일 뒤 삭제), 상품 하나에 파일 약 12개가 든다
# (2026-12-08 실제: 전체 1,650개일 때 파일 20,075개). 2026-12-03 Workers 유료(파일 10만 개)로 옮겨 1,650 → 2,500 (2026-12-08 사용자 결정).
# 전체가 이만큼이면 숨긴 상품이 지워질 때까지 새로 등록하지 않는다.
MAX_TOTAL = int(__import__("os").environ.get("MNBAP_MAX_TOTAL") or 2500)
# 용품 몫: 빈자리 중 이만큼은 용품을 위해 남겨 둔다 (사료·간식이 먼저 다 채우지 않게, 2026-11-30 사용자 요청 '용품 비중 늘리기')
GOODS_TARGET = int(__import__("os").environ.get("MNBAP_GOODS_TARGET") or 300)


def active_count(doc: dict, kind: str | None = None, goods: bool | None = None) -> int:
    """보이는(숨기지 않은) 상품 수. goods=True 면 용품만, False 면 용품 빼고"""
    n = 0
    for p in doc["products"]:
        if p.get("inactive"):
            continue
        is_goods = p["category"].endswith("-goods")
        if goods is None or goods == is_goods:
            n += 1
    return n


def guess_brand(name: str, known: list[str]) -> str | None:
    flat = name.replace(" ", "")
    for b in sorted(known, key=len, reverse=True):
        if b and b.replace(" ", "") in flat:
            return b
    first = re.sub(r"^\[[^\]]*\]\s*", "", name).split()
    return first[0] if first else None


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--category", choices=CATEGORIES, help="검색어를 직접 줄 때의 분류")
    ap.add_argument("--file", help="분류별 검색어 목록 JSON (data/coupang-keywords.json)")
    ap.add_argument("--catalog", action="store_true", help="어바웃펫 성분표 목록의 인기 제품을 쿠팡에서 찾아 등록")
    ap.add_argument("--limit", type=int, default=0, help="--file/--catalog 에서 이번에 처리할 수 (0이면 전부)")
    ap.add_argument("--top", type=int, default=1, help="검색어마다 등록할 상품 수 (기본 1, --catalog 는 항상 1)")
    ap.add_argument("--brand", help="브랜드 이름 (생략하면 상품명에서 추정)")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("keywords", nargs="*")
    args = ap.parse_args()
    if not args.file and not args.catalog and not (args.category and args.keywords):
        ap.error("--category 와 검색어, 또는 --file / --catalog 가 필요합니다")
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")

    client = Client.from_env()
    if not client:
        print("COUPANG_ACCESS_KEY, COUPANG_SECRET_KEY 환경 변수가 없습니다.")
        return 1

    doc = json.loads(PRODUCTS.read_text(encoding="utf-8"))
    taken = {str((p.get("coupang") or {}).get("vendorItemId")) for p in doc["products"]} - {"None"}
    # 같은 쿠팡 상품의 다른 옵션(용량)은 같은 제품이므로 한 번만 등록한다 (--catalog)
    taken_products = {str((p.get("coupang") or {}).get("productId")) for p in doc["products"]} - {"None"}
    # 사이트에서 뺀 쿠팡 상품(이름만으로 어떤 제품인지 정할 수 없는 것 등)은 다시 등록하지 않는다
    blocked = PRODUCTS.parent / "coupang-blocked.json"
    if blocked.exists():
        taken_products |= set(json.loads(blocked.read_text(encoding="utf-8")).get("products", {}))
    known_brands = sorted({p["brand"] for p in doc["products"] if p.get("brand")})
    tried: list[str] = json.loads(TRIED.read_text(encoding="utf-8")) if TRIED.exists() else []
    done_ids = {p.get("aboutpetId") for p in doc["products"]} | set(tried)

    # 할 일: (분류, 검색어, 브랜드, 목록 항목 또는 None)
    jobs: list[tuple[str, str, str | None, dict | None]] = []
    if args.catalog:
        jobs = catalog_jobs(done_ids)
    elif args.file:
        used = {(p.get("coupang") or {}).get("keyword") for p in doc["products"]}
        spec = json.loads(Path(args.file).read_text(encoding="utf-8"))
        for cat, kws in spec.items():
            if cat in CATEGORIES:
                jobs += [(cat, k, args.brand, None) for k in kws if k not in used]
    else:
        jobs = [(args.category, k, args.brand, None) for k in args.keywords]
    if args.limit:
        jobs = jobs[: args.limit]
    # 상품 하나마다 매일 가격 확인에 검색 1회가 든다. 하루 검색 몫으로 확인할 수 있는 만큼만 둔다
    # 어바웃펫 목록은 사료·영양제라, 용품 몫을 남기고 남는 자리만 쓴다
    room = min(MAX_PRODUCTS - GOODS_TARGET - active_count(doc, goods=False), MAX_TOTAL - len(doc["products"]))
    if args.catalog and len(jobs) > room:
        jobs = jobs[: max(room, 0)]
        print(f"상품 수 상한({MAX_PRODUCTS}개) 때문에 {len(jobs)}개만 찾습니다.")
    print(f"{len(jobs)}개를 검색합니다.")

    prices = load_prices()
    date = today_kst()
    added = missed = 0
    picks: list[tuple[str, str, str | None, dict | None, object]] = []

    def flush() -> None:
        """모인 후보를 파트너스 링크로 바꿔 등록하고 저장한다 (중간에 멈춰도 그때까지는 남는다)"""
        nonlocal added
        if args.dry_run or not picks:
            picks.clear()
            return
        links = client.deeplinks([product_page_url(it) for *_, it in picks])
        for category, kw, brand, src, it in picks:
            short = links.get(product_page_url(it))
            m = re.match(r"https://link\.coupang\.com/a/(\w+)", short or "")
            if not m:
                print(f"✗ 링크 만들기 실패: {it.name}")
                continue
            p = {
                "id": m.group(1),
                "category": category,
                "brand": brand or guess_brand(it.name, known_brands),
                "name": it.name,
                "link": short,
                "image": it.image,
                "imageSource": {"site": "coupang", "id": it.product_id, "name": it.name},
                "coupang": {**link_info(it, kw, "catalog" if src else "api"), "linkFor": it.vendor_item_id},
                "nutrition": None,
                "ingredients": None,
                "age": None,
                "origin": None,
                "note": None,
            }
            if src:
                p["aboutpetId"] = src["id"]  # 성분표를 가져올 같은 제품 (fill_ingredients.py 가 먼저 시도)
            doc["products"].append(p)
            record(prices, m.group(1), date, it)
            added += 1
        picks.clear()
        save_products(doc)
        save_prices(prices)
        if args.catalog:
            TRIED.write_text(json.dumps(tried, ensure_ascii=False), encoding="utf-8")

    try:
        for category, kw, brand, src in jobs:
            def found(query: str) -> list:
                items = [it for it in client.search(query) if it.price > 0 and not SKIP_CATEGORY.search(it.category or "")]
                if not src:
                    return items
                scored = sorted(
                    ((catalog_score(kw, brand, src["species"], it.name), it) for it in items
                     if str(it.vendor_item_id) not in taken and it.product_id not in taken_products),
                    # 점수가 같으면 상품명에 용량이 적힌 쿠팡 상품을 먼저 (100g당 가격을 계산할 수 있게)
                    key=lambda x: (-x[0], 0 if re.search(r"\d(?:\.\d+)?\s*kg|\d{3,}\s*g(?![a-z])", x[1].name, re.I) else 1, x[1].rank),
                )
                return [it for s, it in scored if s >= CATALOG_MIN_SCORE][:1]

            items = found(kw)
            if src:
                fresh = items
                if not fresh and (q := short_query(kw, brand)):
                    fresh = found(q)
                    kw_used = q if fresh else kw
                else:
                    kw_used = kw
                if not fresh:
                    missed += 1
                    tried.append(src["id"])
                    print(f"✗ 못 찾음  {kw}")
                    continue
                it = fresh[0]
                print(f"✓ {kw}\n    → {it.price:>9,}원 {it.name}")
            else:
                fresh = [it for it in items if str(it.vendor_item_id) not in taken][: args.top]
                print(f"\n'{kw}' 검색 {len(items)}개 → 등록 후보 {len(fresh)}개")
                for it in fresh:
                    print(f"  {it.price:>9,}원 {it.name}  [{it.category}]")
            for it in fresh:
                taken.add(str(it.vendor_item_id))
                taken_products.add(it.product_id)
                # 매일 가격 수집은 이 검색어로 다시 찾으므로 실제로 찾은 검색어를 남긴다
                picks.append((category, kw_used if src else kw, brand, src, it))
            if len(picks) >= 20:
                flush()
    except RateLimited as e:  # 이번 시간 검색 몫을 다 쓰면 여기까지만 등록하고 다음 실행에서 이어서
        print(f"::notice::{e}")
    finally:
        flush()
    if args.dry_run:
        print(f"\n(미리보기) 찾음 {len(jobs) - missed}개, 못 찾음 {missed}개 (API 호출 {client.calls}회)")
    else:
        print(f"\n{added}개 등록, 못 찾음 {missed}개 (API 호출 {client.calls}회). 성분표는 `python tools/fill_ingredients.py` 로 채우세요.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
