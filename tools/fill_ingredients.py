"""쿠팡 상품의 성분표와 이미지를 자동으로 채운다.

같은 사료는 어느 쇼핑몰에서 팔든 성분표가 같다. 그래서 data/products.json 의 쿠팡 상품 중 성분표가 비어 있는 상품을
어바웃펫(브랜드가 등록한 성분표를 표로 제공)에서 같은 제품을 이름으로 찾아 성분표와 썸네일 주소를 가져온다.
가격은 가져오지 않는다. 이미지는 파일을 복사하지 않고 주소만 저장한다.

사용법:
    python tools/fill_ingredients.py            # 비어 있는 상품을 채우고 저장
    python tools/fill_ingredients.py --dry-run  # 어떤 제품과 짝지어지는지만 출력

수집 원칙: robots.txt가 허용하는 공개 페이지만, 요청 사이 4초 이상, 차단 신호(403/429/WAF)를 받으면 즉시 중단.
"""

from __future__ import annotations

import argparse
import datetime as dt
import html
import os
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PRODUCTS = ROOT / "data" / "products.json"
CACHE = ROOT / ".cache" / "aboutpet_catalog.json"  # 어바웃펫 상품 목록 캐시 (커밋하지 않음)
CACHE_DAYS = 7

BASE = "https://aboutpet.co.kr"
UA = "MnbapBot/0.1 (ingredient lookup; +https://mnbap.com)"
DELAY = 4.0
# 한 번 실행에 쓰는 시간 (분). 다 못 하면 여기까지 저장하고 남은 상품은 다음 실행에서 이어 한다
BUDGET_MIN = float(os.environ.get("MNBAP_FILL_MINUTES") or 8)
# 성분표를 못 찾은 상품은 이 기간 동안 다시 찾지 않는다 (같은 상품만 되풀이하다 뒤 상품까지 못 가지 않게)
RETRY_DAYS = 14

# 어바웃펫 사료·영양제 소분류 (대분류, 중분류, 소분류) — 2026-11-20 확인
DOG, CAT = "12564", "12565"
LEAVES = (
    [(DOG, "12569", x) for x in ("100000179", "100000299", "100000300", "100000301", "100000302", "14247", "12586", "12583", "12587", "100000310", "12589")]
    + [(DOG, "12572", x) for x in ("12601", "12602", "12603", "12604", "12605", "13996")]
    + [(CAT, "12673", x) for x in ("12696", "12686", "12694", "13329", "12697")]
    + [(CAT, "100000311", x) for x in ("12713", "12714", "14000", "12744", "12745", "12717", "12716", "12718", "12715")]
)


class Blocked(Exception):
    pass


_last = 0.0


def fetch(url: str, form: dict | None = None) -> str:
    global _last
    wait = DELAY - (time.time() - _last)
    if wait > 0:
        time.sleep(wait)
    _last = time.time()
    data = urllib.parse.urlencode(form).encode() if form else None
    headers = {"User-Agent": UA}
    if form:
        headers["X-Requested-With"] = "XMLHttpRequest"
    try:
        with urllib.request.urlopen(urllib.request.Request(url, data=data, headers=headers), timeout=30) as r:
            if r.headers.get("x-amzn-waf-action"):
                raise Blocked(url)
            return r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        if e.code in (403, 429):
            raise Blocked(f"HTTP {e.code} {url}") from e
        raise


# ---------- 어바웃펫 상품 목록 ----------

def load_catalog() -> list[dict]:
    if CACHE.exists() and time.time() - CACHE.stat().st_mtime < CACHE_DAYS * 86400:
        cached = json.loads(CACHE.read_text(encoding="utf-8"))
        if cached and "image" in cached[0]:  # 이미지 주소가 없던 예전 캐시는 다시 받는다
            return cached
    items: dict[str, dict] = {}
    for large, mid, leaf in LEAVES:
        offset, total = 0, None
        while total is None or offset < total:
            page = fetch(BASE + "/shop/getScateGoodsList", {
                "dispClsfNo": leaf, "cateCdL": large, "cateCdM": mid, "order": "APET", "page": offset, "rows": 300,
            })
            m = re.search(r"var goodsCount = '(\d+)'", page)
            total = int(m.group(1)) if m else 0
            found = 0
            blocks = list(re.finditer(r'<div class="gd-item[^"]*"([^>]*)>', page))
            for i, m_item in enumerate(blocks):
                a = dict(re.findall(r'data-([a-z-]+)="([^"]*)"', m_item.group(1)))
                if a.get("goodsid"):
                    found += 1
                    # 이 상품 칸(다음 상품 칸 전까지) 안의 썸네일 주소
                    end = blocks[i + 1].start() if i + 1 < len(blocks) else len(page)
                    thumb = re.search(r'<img class="thumb-img" src="([^"]+)"', page[m_item.end():end])
                    items.setdefault(a["goodsid"], {
                        "id": a["goodsid"],
                        "name": html.unescape(a.get("productname", "")),
                        "brand": html.unescape(a.get("brandname", "")),
                        "reviews": int(a.get("scorecnt") or 0),
                        "species": "dog" if large == DOG else "cat",
                        "image": html.unescape(thumb.group(1)) if thumb else None,
                    })
            if not found:
                break
            offset += found
        print(f"  목록 {leaf}: {total}개", file=sys.stderr)
    CACHE.parent.mkdir(exist_ok=True)
    CACHE.write_text(json.dumps(list(items.values()), ensure_ascii=False), encoding="utf-8")
    return list(items.values())


# ---------- 이름으로 같은 제품 찾기 ----------

GENERIC = set("""
강아지 고양이 반려견 반려묘 반려견용 반려묘용 독 캣 dog cat 사료 건식사료 습식사료 건식 습식 전연령 퍼피 어덜트용
1개 세트 증정 랜덤간식 당일출고 소분셋트 소분세트 정품 공식 + 및 용
""".split())


# 쇼핑몰마다 다르게 쓰는 표기를 하나로 맞춘다
SPELLING = {"오리지날": "오리지널", "로얄캐닌": "로얄캐닌", "로열캐닌": "로얄캐닌", "피트 앤 트림": "피트앤트림", "피트&트림": "피트앤트림"}


def unify(name: str) -> str:
    for a, b in SPELLING.items():
        name = name.replace(a, b)
    return name


def tokens(name: str) -> list[str]:
    # "본품 + 덴탈껌 + 소분세트" 같은 덤 구성은 빼고 본품 이름만 본다
    s = re.sub(r"\[[^\]]*\]|\([^)]*\)", " ", unify(name).split("+")[0])
    s = re.sub(r"\d+(?:\.\d+)?\s*(?:kg|g|ml|개입|개|p)\b", " ", s, flags=re.I)
    s = re.sub(r"[,/+·)(\]\[]", " ", s)
    return [t for t in s.split() if t and t.lower() not in GENERIC and t not in GENERIC]


def same_product(a: str, b: str) -> bool:
    """용량·괄호·쿠폰 문구를 빼면 이름이 같은지"""
    def base(n: str) -> str:
        n = re.sub(r"\[[^\]]*\]|\([^)]*\)", " ", unify(n))
        n = re.sub(r"\d+(?:\.\d+)?\s*(?:kg|g|ml|개입|개|p)\b", " ", n, flags=re.I)
        n = re.sub(r"모아보기|리뉴얼|단독|특가|정품|신제품|NEW", " ", n, flags=re.I)
        return re.sub(r"[\s/,·]+", "", n).lower()
    return base(a) == base(b)


def match(product: dict, catalog: list[dict], limit: int = 4) -> list[dict]:
    """쿠팡 상품과 같은 제품으로 보이는 어바웃펫 상품들 (점수순).

    브랜드가 같고, 우리 상품명의 단어가 어바웃펫 이름에 모두 들어 있어야 한다. 같은 제품의 다른 용량도 성분표가 같으므로
    후보로 두지만(어떤 용량에는 성분표가 없을 수 있어 차례로 시도), 서로 다른 제품이 함께 맞으면(예: '지위픽 에어드라이 캣'에
    닭고기·양고기가 모두 맞음) 어느 것인지 알 수 없어 쓰지 않는다.
    2026-11-30: 단어 60%만 맞아도 짝짓던 기준에서 '아투 퍼피'에 '아투 독 오리', '위스카스 주니어'에 성묘용 성분이 붙어 강화했다.
    """
    species = "dog" if product["category"].startswith("dog") else "cat"
    want = tokens(product["name"])
    if not want:
        return []
    brand = (product.get("brand") or "").replace(" ", "")
    scored: list[tuple[float, dict]] = []
    for c in catalog:
        if c["species"] != species:
            continue
        hay = unify(c["name"]).replace(" ", "").lower()
        if brand and brand.lower() not in hay and brand.lower() not in c["brand"].replace(" ", "").lower():
            continue
        if re.search(r"모음|BEST|샘플|체험", c["name"]):
            continue
        if any(t.lower() not in hay for t in want):
            continue
        # 같은 제품 안에서는 단품(GI)·리뷰 많은 상품을 먼저
        scored.append(((0.01 if c["id"].startswith("GI") else 0) + min(c["reviews"], 10000) / 1e7, c))
    scored.sort(key=lambda x: -x[0])
    found = [c for _, c in scored]
    if found and any(not same_product(c["name"], found[0]["name"]) for c in found[1:]):
        print(f"  (후보가 여러 제품이라 쓰지 않음: {' / '.join(dict.fromkeys(c['name'] for c in found))[:120]})")
        return []
    return found[:limit]


# ---------- 성분표 ----------

def _text(fragment: str) -> str:
    t = re.sub(r"<br\s*/?>", "\n", fragment)
    return re.sub(r"[ \t\r\f\v]+", " ", html.unescape(re.sub(r"<[^>]+>", "", t))).strip()


def parse_ingredients(page: str) -> dict | None:
    nut = re.search(r'<table class="tblist a".*?</table>', page, re.S)
    det = re.search(r'<table class="tblist b".*?</table>', page, re.S)
    nutrition: dict[str, float] = {}
    other = None
    for th, rest in re.findall(r"<tr>\s*<th>(.*?)</th>(.*?)</tr>", nut.group(0) if nut else "", re.S):
        name = _text(th)
        cells = [_text(td) for td in re.findall(r"<td[^>]*>(.*?)</td>", rest, re.S)]
        if name == "기타성분":
            other = cells[0] if cells and cells[0] else None
            continue
        m = re.search(r"\d+(?:\.\d+)?", cells[0]) if cells else None  # 제품 표기 함량
        if m:
            nutrition[name] = float(m.group())
    details = {}
    for th, td in re.findall(r"<th>(.*?)</th>\s*<td[^>]*>(.*?)</td>", det.group(0) if det else "", re.S):
        if _text(th) and _text(td):
            details[_text(th)] = _text(td)
    origin = re.search(r"<th[^>]*>\s*제조국 또는 원산지[^<]*</th>\s*<td[^>]*>(.*?)</td>", page, re.S)
    if not nutrition and not details:
        return None
    return {"nutrition": nutrition, "other": other, "details": details, "origin": _text(origin.group(1)) if origin else None}


KEYS = [(r"단백", "protein"), (r"지방", "fat"), (r"섬유", "fiber"), (r"회분", "ash"), (r"칼슘", "calcium"),
        (r"^인$", "phosphorus"), (r"수분", "moisture"), (r"오메가\s*3", "omega3"), (r"오메가\s*6", "omega6")]


def fetch_ingredients(goods_id: str) -> tuple[str, dict] | None:
    source = goods_id
    if goods_id.startswith("GP"):  # 묶음·용량 선택 상품은 필수 구성 단품의 성분표
        lst = fetch(BASE + "/goods/getPakGoodsList", {"goodsId": goods_id, "saleAmt": "0", "addPrcShowYn": "Y", "soldOutExceptYn": "N"})
        # 용량 옵션(GI)이 앞에 나오고 뒤에 추가 상품(PI 등)이 붙는다. 첫 GI가 본품 옵션이다.
        m = re.search(r"\b(GI\d{9})\b", lst)
        if not m:
            return None
        source = m.group(1)
    elif not goods_id.startswith(("GI", "PI")):  # PI(입점 판매자 상품)도 같은 성분표가 있다 (2026-12-03 확인. 그전엔 건너뛰었다)
        return None
    q = urllib.parse.urlencode({"goodsCstrtTpCd": "ITEM", "igdtInfoLnkYn": "Y", "isTwcCategory": "true", "goodsId": source,
                                "compGoodsId": "", "saleAmt": "0", "attrShowTpCd": "20", "dispTpNm": "일반"})
    info = parse_ingredients(fetch(f"{BASE}/goods/getGoodsDetail?{q}"))
    return (source, info) if info else None


def apply(product: dict, src_name: str, src_id: str, info: dict) -> None:
    nutrition = {}
    for label, value in info["nutrition"].items():
        key = next((k for pat, k in KEYS if re.search(pat, label.strip())), None)
        # 0 은 '표기 없음'으로 쓰인 칸이다 (수분 0% 사료는 없다). 값으로 쓰지 않는다.
        if key and key not in nutrition and value:
            nutrition[key] = value
    d = info["details"]
    product["nutrition"] = nutrition or None
    product["ingredients"] = d.get("원료구성") or d.get("원재료") or None
    product["age"] = product.get("age") or d.get("권장 연령")
    product["origin"] = product.get("origin") or info.get("origin")
    product["note"] = product.get("note") or info.get("other")
    product["ingredientSource"] = {"site": "aboutpet", "id": src_id, "name": src_name}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stderr.reconfigure(encoding="utf-8")

    doc = json.loads(PRODUCTS.read_text(encoding="utf-8"))
    started = time.time()
    today = dt.date.today()

    def out_of_time() -> bool:
        return time.time() - started > BUDGET_MIN * 60

    def save() -> None:
        if not args.dry_run:
            PRODUCTS.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")

    def tried_recently(p: dict) -> bool:
        at = p.get("ingredientTriedAt")
        return bool(at) and (today - dt.date.fromisoformat(at)).days < RETRY_DAYS

    # 어바웃펫 목록은 사료·영양제라 간식·용품에는 쓰지 않는다 (엉뚱한 성분표가 붙지 않게)
    foodlike = [p for p in doc["products"] if p["category"].rsplit("-", 1)[-1] in ("food", "supplement") and not p.get("inactive")]
    # 관리자가 [성분 지우기]한 상품(ingredientBlocked)은 다시 채우지 않는다
    todo = [p for p in foodlike if not p.get("nutrition") and not p.get("ingredients") and not tried_recently(p) and not p.get("ingredientBlocked")]
    # 어바웃펫 목록에서 출발한 상품(같은 제품이 확실함)과 한 번도 시도하지 않은 상품을 먼저
    todo.sort(key=lambda p: (not p.get("aboutpetId"), bool(p.get("ingredientTriedAt"))))
    need_image = [p for p in foodlike if not p.get("image")]
    if not todo and not need_image:
        print("성분표와 이미지가 비어 있는 상품이 없습니다.")
        return 0
    try:
        catalog = load_catalog()
        print(f"어바웃펫 상품 {len(catalog)}개에서 찾습니다. 성분표 대상 {len(todo)}개, 이미지 대상 {len(need_image)}개")

        # 이미지: 가장 잘 맞는 같은 제품의 썸네일 주소 (파일은 복사하지 않고 주소만 저장)
        for p in need_image:
            c = next((x for x in match(p, catalog) if x.get("image")), None)
            if not c:
                print(f"✗ 이미지 못 찾음  {p['name']}")
                continue
            print(f"🖼 {p['name']}\n    = {c['name']} ({c['id']})")
            if not args.dry_run:
                p["image"] = c["image"]
                p["imageSource"] = {"site": "aboutpet", "id": c["id"], "name": c["name"]}

        cache: dict[str, tuple[str, dict] | None] = {}
        by_id = {c["id"]: c for c in catalog}
        filled = tried = 0
        for i, p in enumerate(todo):
            if out_of_time():
                print(f"[시간] {BUDGET_MIN:g}분이 지나 여기까지 저장합니다. 남은 {len(todo) - i}개는 다음 실행에서.")
                break
            if i and i % 20 == 0:
                save()  # 중간에 멈춰도 찾은 성분표는 남게
            tried += 1
            candidates = match(p, catalog)
            # coupang_add.py --catalog 로 등록한 상품은 출발한 목록 제품을 먼저 시도한다
            start = by_id.get(p.get("aboutpetId") or "")
            # 등록 뒤 쿠팡 연결이 바뀐 상품(용량 채우기·다시 연결)은 다른 제품이 됐을 수 있다
            # (예: 데이스포 종합 영양제 → 에이치시리즈 장건강). 지금 이름이 출발 제품과 60% 이상 맞을 때만 믿는다
            if start and (p.get("coupang") or {}).get("linkedBy") != "catalog":
                want = tokens(p["name"])
                hay = unify(start["name"]).replace(" ", "").lower()
                if sum(1 for t in want if t.lower() in hay) / max(len(want), 1) < 0.6:
                    print(f"  (출발 제품과 이름이 달라 쓰지 않음: {start['name']})")
                    start = None
            if start:
                # 출발한 제품, 그리고 이름이 같고 용량만 다른 상품에서만 가져온다 (이름이 비슷한 다른 제품은 쓰지 않는다)
                candidates = [start] + [c for c in candidates if c["id"] != start["id"] and same_product(c["name"], start["name"])]
            if not candidates:
                print(f"✗ 못 찾음   {p['name']}")
                if not args.dry_run:
                    p["ingredientTriedAt"] = today.isoformat()
                continue
            print(f"→ {p['name']}")
            for c in candidates:
                print(f"    ? {c['name']} ({c['id']})")
                if args.dry_run:
                    continue
                if c["id"] not in cache:
                    cache[c["id"]] = fetch_ingredients(c["id"])
                got = cache[c["id"]]
                if not got:
                    print("      성분표 없음, 다음 후보")
                    continue
                apply(p, c["name"], got[0], got[1])
                p.pop("ingredientTriedAt", None)
                filled += 1
                print(f"    ✓ 단백질 {p['nutrition'].get('protein') if p['nutrition'] else '-'}%, 원료 {'있음' if p['ingredients'] else '없음'}")
                break
            else:
                if not args.dry_run:
                    print("    ✗ 후보 모두 성분표 없음")
                    p["ingredientTriedAt"] = today.isoformat()
        print(f"성분표 채움 {filled}개 / 시도 {tried}개 (대상 {len(todo)}개)")
    except Blocked as e:
        print(f"[중단] 차단 신호: {e}", file=sys.stderr)
        save()  # 여기까지 찾은 것은 남긴다
        return 2
    if not args.dry_run:
        save()
        print("저장: data/products.json")
    return 0


if __name__ == "__main__":
    sys.exit(main())
