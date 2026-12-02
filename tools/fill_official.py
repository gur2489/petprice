"""브랜드 공식 홈페이지에서 성분을 채운다 (성분이 글자로 공개되어 있고 robots.txt 가 허용하는 곳만).

  python tools/fill_official.py --dry-run     짝지어지는 결과만 보기
  python tools/fill_official.py              채워서 data/products.json 저장
  python tools/fill_official.py --refresh    공식 사이트 목록을 새로 받기 (기본은 7일 캐시)
  python tools/fill_official.py --overwrite  직접 옮겨 적은 성분표도 덮어쓰기 (기본은 건드리지 않음)

출처
  - 힐스 (www.hillspet.co.kr): 한글 원재료(표기 순서), 수분 제외 '평균' 영양 성분, 칼로리
  - 오리젠·아카나 (apac.orijenpetfoods.com, apac.acana.com): 포장과 같은 보증 성분, 칼로리, 영어 원재료
  - 네츄럴코어 (www.naturalcore.co.kr): 상품 상세의 보증성분 표(수분 포함). 원재료는 글로 없음
  - 하림펫푸드 (www.harimpetfood.com): 상품 설명의 영양 정보(수분 포함)·원재료 (본 상품 페이지만)
  - 로얄캐닌 (www.royalcanin.com/kr): 한글 원재료, 보증 성분(수분은 대부분 적혀 있지 않음, 추정하지 않음), 칼로리
    (한글 보증 성분이 없는 페이지는 같은 페이지의 영문 'Analytical constituants' 값을 쓰고 출처에 영문 표기라고 남긴다. 2026-12-02)
  - 우리와 (wooriwa.com): 이즈칸·웰츠·프로베스트·ANF 상품 페이지의 등록성분량(수분 포함)·원재료명·대사에너지 (2026-12-02)
    (영어 원재료는 화면에 보여 주지 않고 알레르기 원료 감지에만 쓴다)

규칙
  - 어바웃펫에서 가져온 값보다 공식 값을 우선한다. 직접 옮겨 적은 값은 --overwrite 가 없으면 그대로 둔다.
  - 요청 사이 2초 쉬고, 차단 신호(403/429)가 오면 멈춘다.
"""

from __future__ import annotations

import argparse
import html as htmllib
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import urllib.robotparser
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fill_ingredients import tokens, unify  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
PRODUCTS = ROOT / "data" / "products.json"
CACHE = ROOT / ".cache" / "official"
CACHE_DAYS = 7
UA = "MnbapBot/0.1 (ingredient lookup; +https://mnbap.com)"
DELAY = 2.0


class Blocked(Exception):
    pass


_robots: dict[str, urllib.robotparser.RobotFileParser] = {}
_last = 0.0


def allowed(url: str) -> bool:
    host = re.match(r"https?://[^/]+", url).group(0)
    if host not in _robots:
        rp = urllib.robotparser.RobotFileParser(host + "/robots.txt")
        # 우리 UA 로 읽는다 (기본 Python UA 를 403 으로 막는 사이트가 있어 robots.txt 를 못 읽고 전부 막힌 것으로 판단했다. 2026-12-02 wooriwa.com)
        # 401·403 이면 전부 막힘, 404 면 제한 없음(표준), 그 밖의 오류는 보수적으로 막는다
        try:
            with urllib.request.urlopen(urllib.request.Request(host + "/robots.txt", headers={"User-Agent": UA}), timeout=30) as r:
                rp.parse(r.read().decode("utf-8", "replace").splitlines())
        except urllib.error.HTTPError as e:
            if e.code in (401, 403):
                rp.disallow_all = True
            elif 400 <= e.code < 500:
                rp.allow_all = True
            else:
                rp = None
        except Exception:
            rp = None  # robots.txt 를 못 읽으면 보수적으로 막는다
        _robots[host] = rp
    rp = _robots[host]
    return bool(rp and rp.can_fetch(UA, url))


def fetch(url: str) -> str:
    global _last
    if not allowed(url):
        raise Blocked(f"robots.txt 가 허용하지 않음: {url}")
    wait = DELAY - (time.time() - _last)
    if wait > 0:
        time.sleep(wait)
    _last = time.time()
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "ko,en;q=0.8"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        if e.code in (403, 429):
            raise Blocked(f"{e.code} {url}") from e
        raise


def text_of(fragment: str) -> str:
    t = re.sub(r"<script[\s\S]*?</script>|<style[\s\S]*?</style>", " ", fragment)
    t = re.sub(r"<br\s*/?>", " ", t)
    t = re.sub(r"<[^>]+>", " ", t)
    return re.sub(r"\s+", " ", htmllib.unescape(t)).strip()


def cached(name: str, build, refresh: bool) -> list[dict]:
    CACHE.mkdir(parents=True, exist_ok=True)
    f = CACHE / f"{name}.json"
    if f.exists() and not refresh and time.time() - f.stat().st_mtime < CACHE_DAYS * 86400:
        return json.loads(f.read_text(encoding="utf-8"))
    rows = build()
    f.write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf-8")
    return rows


# ---------- 힐스 ----------

HILLS = "https://www.hillspet.co.kr"
HILLS_DM = {"단백질": "protein", "지방": "fat", "탄수화물": "carbs", "조섬유": "fiber", "칼슘": "calcium", "인": "phosphorus"}


def parse_hills(page: str, url: str) -> dict | None:
    title = re.search(r"<title>([\s\S]*?)</title>", page)
    h1 = re.search(r'<h1 class="product-detail-title">([\s\S]*?)</h1>', page)
    if not h1:
        return None
    line = text_of(title.group(1)).split("|")[-1].strip() if title else "힐스"
    dm: dict[str, float] = {}
    i = page.find("Dry Matter")
    if i >= 0:
        for k, v in re.findall(r"<tr><td>(.*?)</td><td>(.*?)</td></tr>", page[i : i + 6000]):
            k, v = text_of(k), text_of(v)
            num = re.match(r"([\d.]+)\s*%", v)
            if not num:
                continue
            key = HILLS_DM.get(k) or ("omega3" if "Omega-3" in k else "omega6" if "Omega-6" in k else None)
            if key:
                dm[key] = float(num.group(1))
    ingredients = None
    for seg in re.findall(r'<div class="segment[^"]*">([\s\S]*?)</div>', page):
        t = text_of(seg)
        if re.search(r"[가-힣]", t) and t.count(",") >= 5 and "kcal" not in t:
            ingredients = t
            break
    kcal = re.search(r"([\d,]+)\s*kcal/kg", text_of(page))
    return {
        "url": url,
        "brand": "힐스",
        "species": "dog" if "/dog-food/" in url else "cat",
        "name": f"{line} {text_of(h1.group(1))}",
        "dm": dm,
        "ingredients": ingredients,
        "kcal": int(kcal.group(1).replace(",", "")) if kcal else None,
    }


def hills_catalog() -> list[dict]:
    sitemap = fetch(f"{HILLS}/sitemap.xml")
    urls = [u for u in re.findall(r"<loc>([^<]+)</loc>", sitemap) if re.search(r"/(dog|cat)-food/", u)]
    print(f"  힐스 상품 페이지 {len(urls)}개를 읽습니다 (약 {len(urls) * DELAY / 60:.0f}분)", file=sys.stderr)
    rows = []
    for u in urls:
        r = parse_hills(fetch(u), u)
        if r and (r["dm"] or r["ingredients"]):
            rows.append(r)
    return rows


# ---------- 오리젠 · 아카나 (Champion Petfoods 아시아·태평양) ----------

CHAMPION = [
    ("오리젠", "https://apac.orijenpetfoods.com", "/en/dogs/dog-food", "dog"),
    ("오리젠", "https://apac.orijenpetfoods.com", "/en/cats/cat-food", "cat"),
    ("아카나", "https://apac.acana.com", "/en/dogs/dog-food", "dog"),
    ("아카나", "https://apac.acana.com", "/en/cats/cat-food", "cat"),
]
GA = [
    (r"crude protein", "protein"),
    (r"fat content|crude fat", "fat"),
    (r"crude ash", "ash"),
    (r"crude fib(?:er|re)s?", "fiber"),
    (r"moisture", "moisture"),
    (r"calcium", "calcium"),
    (r"phosphorus", "phosphorus"),
    (r"omega-3", "omega3"),
    (r"omega-6", "omega6"),
]


def parse_champion(page: str, url: str, brand: str, species: str) -> dict | None:
    h1 = re.search(r"<h1[^>]*>([\s\S]*?)</h1>", page)
    t = text_of(page)
    ga = re.search(r"Guaranteed Analysis (.+?) How to Feed", t)
    if not h1 or not ga:
        return None
    nutrition: dict[str, float] = {}
    extra = []
    for label, num in re.findall(r"([A-Za-z][A-Za-z0-9\-() ]*?)\s+(?:\((?:min|max)\.?\)\s*)?(\d+(?:\.\d+)?)\s*%", ga.group(1)):
        low = label.strip().lower()
        key = next((k for pat, k in GA if re.fullmatch(pat, low) or re.search(pat, low)), None)
        if key and key not in nutrition:
            nutrition[key] = float(num)
        elif "dha" in low or "epa" in low:
            extra.append(f"{'DHA' if 'dha' in low else 'EPA'} {num}%")
    kcal = re.search(r"Metaboli[sz]able energy is ([\d,]+) ?kcal/kg", t, re.I)
    # 원재료: "Ingredients & Analysis Ingredients" 다음부터 첨가물·성분표·칼로리 설명이 나오기 전까지
    ing = None
    start = t.find("Ingredients & Analysis Ingredients ")
    if start >= 0:
        body = t[start + len("Ingredients & Analysis Ingredients ") :]
        stop = re.search(r"ADDITIVES|[A-Z][a-z]+ additives|Additives|Guaranteed Analysis|Metaboli[sz]able|\s\*", body)
        cut = stop.start() if stop else len(body)
        text = body[:cut].strip().rstrip(".").strip()
        ing = re.match(r"(.+)", text) if text.count(",") >= 5 else None
    return {
        "url": url,
        "brand": brand,
        "species": species,
        "name": text_of(h1.group(1)).replace("™", "").replace("®", ""),
        "nutrition": nutrition,
        "note": ", ".join(extra) or None,
        "ingredientsEn": ing.group(1).strip() if ing else None,
        "kcal": int(kcal.group(1).replace(",", "")) if kcal else None,
    }


def champion_catalog() -> list[dict]:
    rows, seen = [], set()
    for brand, host, path, species in CHAMPION:
        listing = fetch(host + path)
        links = sorted(set(re.findall(r'href="(/en/[^"]*ap-(?:ori|ns-aca)-[^"]+\.html)"', listing)))
        print(f"  {brand} {species}: 상품 {len(links)}개", file=sys.stderr)
        for link in links:
            url = host + link
            if url in seen:
                continue
            seen.add(url)
            r = parse_champion(fetch(url), url, brand, species)
            if r:
                rows.append(r)
    return rows


# ---------- 로얄캐닌 (로얄캐닌 코리아) ----------

RC = "https://www.royalcanin.com"
RC_GA = [(r"단백", "protein"), (r"지방", "fat"), (r"섬유", "fiber"), (r"회분", "ash"), (r"수분", "moisture"), (r"칼슘", "calcium"), (r"인$", "phosphorus")]
RC_GA_EN = [(r"protein", "protein"), (r"fat", "fat"), (r"fib", "fiber"), (r"ash", "ash"), (r"moisture", "moisture"), (r"calcium", "calcium"), (r"phosphorus", "phosphorus")]
# 로얄캐닌 코리아 페이지는 대부분 수분을 적지 않는다. 수분은 추정하지 않는다 (없으면 수분 제외 계산을 하지 않는다).


def _find_key(o, key):
    """중첩된 dict/list 에서 key 의 첫 값"""
    if isinstance(o, dict):
        if key in o:
            return o[key]
        o = list(o.values())
    if isinstance(o, list):
        for v in o:
            r = _find_key(v, key)
            if r is not None:
                return r
    return None


def parse_royalcanin(page: str, url: str) -> dict | None:
    # 페이지에 함께 실린 다른 제품(같이 먹이기 추천 습식 등)과 섞이지 않도록 본 제품(original_product)만 본다
    m = re.search(r'<script id="__NEXT_DATA__" type="application/json">(.*?)</script>', page, re.S)
    if not m:
        return None
    data = json.loads(m.group(1))
    resp = _find_key(data, "productData") or {}
    prod = (resp.get("response") or {}).get("original_product") if isinstance(resp, dict) else None
    title = _find_key(data, "productTitle")
    if not prod or not title:
        return None
    comp = next((c["composition"] for c in prod.get("composition") or [] if c.get("composition")), None)
    add = next((c["additives"] for c in prod.get("composition") or [] if c.get("additives")), None)
    if not (comp or add):
        return None
    nutrition: dict[str, float] = {}
    for label, num in re.findall(r"([가-힣 ]+?)\s*(\d+(?:\.\d+)?)\s*%", (add or "").split("※")[0]):
        key = next((k for pat, k in RC_GA if re.search(pat, label.strip())), None)
        if key and key not in nutrition:
            nutrition[key] = float(num)
    lang = "ko"
    if not nutrition:
        # 한글 보증 성분이 없으면 같은 페이지의 영문 값 ("Analytical constituants: Protein: 30.0% - Fat content: 20.0% - ...")
        # 2026-12-02: 로얄캐닌 코리아 페이지 200개 중 112개가 이 형태라 수치를 못 읽고 있었다. 포장지 표기와 기준이 다를 수 있어 출처에 영문 표기라고 남긴다
        en = next((c["analytical_constituants"] for c in prod.get("composition") or [] if c.get("analytical_constituants")), None)
        for label, num in re.findall(r"([A-Za-z][A-Za-z -]*?)\s*:\s*(\d+(?:\.\d+)?)\s*%", en or ""):
            key = next((k for pat, k in RC_GA_EN if re.search(pat, label.strip(), re.I)), None)
            if key and key not in nutrition:
                nutrition[key] = float(num)
        lang = "en" if nutrition else "ko"
    wet = (prod.get("technology") or {}).get("code") != "dry"
    energy = prod.get("reference_energy_value_per_weight") or {}
    return {
        "url": url,
        "brand": "로얄캐닌",
        "species": "dog" if "/dogs/" in url else "cat",
        "name": htmllib.unescape(title) + (" 습식" if wet else ""),
        "nutrition": nutrition or None,
        "ingredients": comp.strip() if comp and comp.count(",") >= 3 else None,
        "kcal": int(energy["amount"]) if energy.get("unit") == "kcal/kg" and energy.get("amount") else None,
        **({"lang": "en"} if lang == "en" else {}),
    }


def royalcanin_catalog() -> list[dict]:
    sitemap = fetch(f"{RC}/kr/ko-kr/sitemap/sitemap-products.xml")
    urls = [u for u in re.findall(r"<loc>([^<]+)</loc>", sitemap) if "/products/" in u]
    print(f"  로얄캐닌 상품 페이지 {len(urls)}개를 읽습니다 (약 {len(urls) * DELAY / 60:.0f}분)", file=sys.stderr)
    rows = []
    for u in urls:
        try:
            r = parse_royalcanin(fetch(u), u)
        except urllib.error.HTTPError:
            continue
        if r:
            rows.append(r)
    return rows


# ---------- 하림펫푸드 (하림펫푸드 공식몰) ----------

HARIM = "https://www.harimpetfood.com"
HARIM_GA = [(r"단백", "protein"), (r"지방", "fat"), (r"섬유", "fiber"), (r"회분", "ash"), (r"수분", "moisture"), (r"칼슘", "calcium"), (r"^인$", "phosphorus")]
# 용량·묶음·행사 상품이 아닌 '본 상품' 페이지만 본다 (주소의 상품명에 용량·개수가 없는 것)
HARIM_SKIP = re.compile(r"\d+\s*(?:g|kg|개|입|ea)|빠른배송|특가|증정|혜택|전용|골라담기|택1|세트|set|하루양갱|건강볼|쿠키|육포|무스|퀴진|레시피|밀-|크리미|퍼프|필렛|슬림|패티|트라이얼|웰컴|키트|카드|장난감|선물|케이크|영양톡톡|파테|스프|만두|멍치킨|골드듀|아이스크림|케어-step|식단|동결건조|스쿱", re.I)


def parse_harim(page: str, url: str) -> dict | None:
    t = text_of(page)
    ga = re.search(r"영양\s*정보\s*:\s*(.+?)입니다", t)
    if not ga:
        return None
    nutrition: dict[str, float] = {}
    for label, num in re.findall(r"([가-힣]+)\s*(\d+(?:\.\d+)?)\s*%", ga.group(1)):
        key = next((k for pat, k in HARIM_GA if re.search(pat, label.replace("조", "", 1) if label.startswith("조") else label)), None)
        if key and key not in nutrition:
            nutrition[key] = float(num)
    ing = re.search(r"원재료(?:\s*및\s*주의사항)?\s*:\s*(.+?)(?:\s+-\s|\.\s|$)", t)
    slug = urllib.parse.unquote(url.rstrip("/").split("/")[-2])
    name = slug.replace("-", " ")
    return {
        "url": url,
        "brand": "하림펫푸드",
        "species": "cat" if re.search(r"\bcat\b|캣", name, re.I) else "dog",
        "name": name,
        "nutrition": nutrition or None,
        "ingredients": ing.group(1).strip() if ing and ing.group(1).count(",") >= 5 else None,
        "kcal": None,
    }


def harim_catalog() -> list[dict]:
    sitemap = fetch(f"{HARIM}/sitemap.xml")
    urls = []
    for u in re.findall(r"<loc>([^<]*/product/[^<]+)</loc>", sitemap):
        slug = urllib.parse.unquote(u.rstrip("/").split("/")[-2])
        if re.match(r"(밥이보약|더리얼)", slug) and not HARIM_SKIP.search(slug):
            # 사이트맵 주소에 한글이 그대로 들어 있어 요청 전에 퍼센트 인코딩한다
            urls.append(urllib.parse.quote(u.replace("https://harimpetfood.com", HARIM), safe=":/%"))
    print(f"  하림펫푸드 상품 페이지 {len(urls)}개를 읽습니다 (약 {len(urls) * DELAY / 60:.0f}분)", file=sys.stderr)
    rows = []
    for u in urls:
        try:
            r = parse_harim(fetch(u), u)
        except urllib.error.HTTPError:
            continue
        if r and (r["nutrition"] or r["ingredients"]):
            rows.append(r)
    return rows


# ---------- 네츄럴코어 (네츄럴코어 공식몰) ----------

NC = "https://www.naturalcore.co.kr"
NC_GA = [(r"단백", "protein"), (r"지방", "fat"), (r"섬유", "fiber"), (r"회분", "ash"), (r"수분", "moisture"), (r"칼슘", "calcium"), (r"^인$", "phosphorus")]
# 공식 이름의 영어 발음 표기를 쿠팡 상품명에서 쓰는 말로 바꾼다
NC_WORDS = [("램", "양고기"), ("덕", "오리"), ("살몬", "연어"), ("sd", "슬림다운"), ("베지테리안", "베지테리언")]
NC_SKIP = re.compile(r"샘플|기획|샘플러|모래|에코솔루션|고구마가|콩고기|\d+\s*g/|\d+g$", re.I)


def parse_naturalcore(page: str, url: str) -> dict | None:
    t = text_of(page)
    m = re.search(r"보증성분 보증성분 (.+?) 상품상세정보", t)
    if not m:
        return None
    body = m.group(1)
    first_num = re.search(r"\d", body)
    labels = re.findall(r"[가-힣]+", body[: first_num.start()] if first_num else body)
    values = re.findall(r"(\d+(?:\.\d+)?)\s*%", body)
    if not labels or len(labels) != len(values):
        return None  # 표 모양이 다르면 짝이 어긋날 수 있어 쓰지 않는다
    nutrition: dict[str, float] = {}
    for label, num in zip(labels, values):
        lab = label[1:] if label.startswith("조") else label
        key = next((k for pat, k in NC_GA if re.search(pat, lab)), None)
        if key and key not in nutrition:
            nutrition[key] = float(num)
    slug = urllib.parse.unquote(url.rstrip("/").split("/")[-2])
    name = re.sub(r"-?\d+(?:\.\d+)?kg", "", slug).replace("-", " ").strip()
    for a, b in NC_WORDS:
        name = re.sub(rf"(?<![가-힣a-z]){a}(?![가-힣a-z])", b, name)
    return {
        "url": url,
        "brand": "네츄럴코어",
        "species": "cat" if re.search(r"고양이|캣|\bc\d", name) else "dog",
        "name": name,
        "nutrition": nutrition or None,
        "ingredients": None,
        "kcal": None,
    }


def naturalcore_catalog() -> list[dict]:
    sitemap = fetch(f"{NC}/sitemap.xml")
    urls = []
    for u in re.findall(r"<loc>([^<]*/product/[^<]+)</loc>", sitemap):
        slug = urllib.parse.unquote(u.rstrip("/").split("/")[-2])
        # 베네: 2026-12-02 추가 (글자 보증성분 있음 확인. 에코플러스는 성분표가 이미지라 읽히지 않는다)
        if re.match(r"(에코|센시티브케어|고양이|베네)", slug) and not NC_SKIP.search(slug + "/"):
            urls.append(urllib.parse.quote(re.sub(r"https://(www\.)?naturalcore\.co\.kr", NC, u), safe=":/%"))
    print(f"  네츄럴코어 상품 페이지 {len(urls)}개를 읽습니다 (약 {len(urls) * DELAY / 60:.0f}분)", file=sys.stderr)
    rows = []
    for u in urls:
        try:
            r = parse_naturalcore(fetch(u), u)
        except urllib.error.HTTPError:
            continue
        if r and r["nutrition"]:
            rows.append(r)
    return rows


# ---------- 우리와 (이즈칸·웰츠·프로베스트·ANF) ----------
# wooriwa.com 은 워드프레스 글 하나가 상품 하나다. 상품 주소 앞부분(iskhan-·wealtz-·probest-·anf-)으로 브랜드를 안다.
# 페이지에 '등록성분량'(조단백질 35.0% 이상 … 수분 10.0% 이하), '대사에너지 (열량) : 4,150kcal/kg', '원재료명'이 글자로 있다 (2026-12-02 확인)

WRW = "https://wooriwa.com"
WRW_BRANDS = {"iskhan": "이즈칸", "wealtz": "웰츠", "probest": "프로베스트", "anf": "ANF"}
WRW_GA = [(r"단백", "protein"), (r"지방", "fat"), (r"섬유", "fiber"), (r"회분", "ash"), (r"수분", "moisture"), (r"칼슘", "calcium"), (r"^인$", "phosphorus"),
          (r"오메가\s*-?\s*3", "omega3"), (r"오메가\s*-?\s*6", "omega6")]


def parse_wooriwa(page: str, url: str) -> dict | None:
    slug = url.rstrip("/").rsplit("/", 1)[-1].lower()
    brand = WRW_BRANDS.get(slug.split("-", 1)[0])
    title = re.search(r"<title>(.*?)</title>", page, re.S)
    if not brand or not title:
        return None
    name = re.sub(r"\s*[-–]\s*우리와 주식회사\s*$", "", htmllib.unescape(title.group(1)).strip())
    nutrition: dict[str, float] = {}
    for item in re.findall(r'<li class="ing-item">(.*?)</li>', page, re.S):
        label = re.search(r'class="name">(.*?)</h5>', item, re.S)
        value = re.search(r'class="weight">(.*?)</p>', item, re.S)
        num = re.search(r"(\d+(?:\.\d+)?)\s*%", text_of(value.group(1))) if value else None
        if not label or not num:
            continue
        lab = text_of(label.group(1))
        lab = lab[1:] if lab.startswith("조") else lab
        key = next((k for pat, k in WRW_GA if re.search(pat, lab)), None)
        if key and key not in nutrition:
            nutrition[key] = float(num.group(1))
    kcal = re.search(r"([\d,]+)\s*kcal\s*/\s*kg", page, re.I)
    ingredients = None
    m = re.search(r">\s*원재료명\s*</h2>(.*?)>\s*등록성분량\s*</h2>", page, re.S)
    if m:
        t = text_of(m.group(1))
        ingredients = t if t.count(",") >= 3 else None
    if not nutrition and not ingredients:
        return None
    t = f"{slug} {name}"
    species = "cat" if re.search(r"(^|-)cat(-|$)|캣|고양이|키튼", t) else "dog" if re.search(r"(^|-)(dog|puppy)(-|$)|독|강아지|퍼피", t) else None
    if not species:
        return None
    return {
        "url": url,
        "brand": brand,
        "species": species,
        "name": name,
        "nutrition": nutrition or None,
        "ingredients": ingredients,
        "kcal": int(kcal.group(1).replace(",", "")) if kcal else None,
    }


def wooriwa_catalog() -> list[dict]:
    index = fetch(f"{WRW}/sitemap_index.xml")
    urls: list[str] = []
    for sm in re.findall(r"<loc>([^<]*post-sitemap\d*\.xml)</loc>", index):
        for u in re.findall(r"<loc>([^<]+)</loc>", fetch(sm)):
            slug = u.rstrip("/").rsplit("/", 1)[-1].lower()
            if slug.split("-", 1)[0] in WRW_BRANDS and u not in urls:
                urls.append(u)
    print(f"  우리와 상품 페이지 {len(urls)}개를 읽습니다 (약 {len(urls) * DELAY / 60:.0f}분)", file=sys.stderr)
    rows = []
    for u in urls:
        try:
            r = parse_wooriwa(fetch(u), u)
        except urllib.error.HTTPError:
            continue
        if r:
            rows.append(r)
    return rows


# ---------- 나우 (NOW FRESH, Petcurean 해외 공식 홈페이지 /en/) ----------
# 국내 전용 페이지가 없어 국제판(/en/) 값을 쓴다. 화면에 '해외 공식 값'이라고 알린다.
# 'Dietary Fibre'(총식이섬유)는 조섬유와 다른 측정값이고 'Total Carbohydrate'는 자체 계산값이라 쓰지 않는다.

NOW = "https://nowfresh.com"
# 공식 표기: "Crude protein (min) 30%", "Crude fibre (max) 3.5%", "Ash (max) 6%", "*Omega-3 (min) 0.8%"
# 두 번째 표기("Protein (min) 24% 26.4 g")도 읽는다. "Dietary Fibre"(식이섬유 총량)는 조섬유와 다른 값이라 읽지 않는다.
NOW_GA = [("protein", r"\b(?:Crude )?protein"), ("fat", r"\b(?:Crude )?fat"), ("fiber", r"Crude fib(?:re|er)"), ("moisture", r"Moisture"),
          ("ash", r"\bAsh"), ("calcium", r"Calcium"), ("phosphorus", r"Phosphorus"), ("omega6", r"Omega-6"), ("omega3", r"Omega-3")]


def parse_now(page: str, url: str) -> dict | None:
    t = text_of(page)
    h1 = re.search(r"<h1[^>]*>([\s\S]*?)</h1>", page)
    i = t.find("Pet Nutrition Facts")
    if not h1 or i < 0:
        return None
    facts = t[i : i + 1500]
    nutrition: dict[str, float] = {}
    for key, label in NOW_GA:
        m = re.search(label + r"\s*\((?:min|max)\)\s*(\d+(?:\.\d+)?)\s*%", facts, re.I)
        if m:
            nutrition[key] = float(m.group(1))
    # 단백질·지방·수분이 모두 읽혀야 쓴다 (일부만 읽힌 값은 비교를 틀리게 만든다)
    if not all(k in nutrition for k in ("protein", "fat", "moisture")):
        nutrition = {}
    cal = re.search(r"ME \(calculated\) = ([\d,]+) kcal/kg", t)
    cup = re.search(r"Calories \(calculated\) = ([\d,]+) kcal/cup \((\d+(?:\.\d+)?) g\)", t)
    kcal = int(cal.group(1).replace(",", "")) if cal else round(int(cup.group(1).replace(",", "")) / float(cup.group(2)) * 1000) if cup else None
    ing = None
    m = re.search(r'<p class="ingredientDetail_text[^"]*">([\s\S]*?)</p>', page)
    if m:
        text = text_of(re.sub(r'<span class="dots">[\s\S]*?</span>', "", m.group(1))).strip()
        ing = text if text.count(",") >= 5 else None
    return {
        "url": url,
        "brand": "now",
        "species": "cat" if "/cat-food/" in url else "dog",
        "name": text_of(h1.group(1)),
        "nutrition": nutrition or None,
        "ingredientsEn": ing,
        "kcal": kcal,
    }


def now_catalog() -> list[dict]:
    sitemap = fetch(f"{NOW}/sitemap.xml")
    urls = [u for u in re.findall(r"<loc>([^<]+)</loc>", sitemap) if re.match(rf"{NOW}/en/(dog|cat)-food/dry/[^/]+$", u)]
    print(f"  나우 상품 페이지 {len(urls)}개를 읽습니다", file=sys.stderr)
    rows = []
    for u in urls:
        r = parse_now(fetch(u), u)
        if r and r["nutrition"]:
            rows.append(r)
    return rows


# ---------- 브릿 (체코 본사, 해외 공식 홈페이지) ----------
# 제품 페이지에 'Analytical components' 표(조단백·조지방·조섬유·조회분·수분·칼슘·인)와 kcal/kg, 원재료(Composition)가 글자로 있다.

BRIT = "https://brit.pet"
BRIT_GA = [("protein", r"Crude protein"), ("fat", r"Crude fat"), ("fiber", r"Crude fibres?|Crude fibers?"), ("ash", r"Crude ash"),
           ("moisture", r"Moisture"), ("calcium", r"Calcium"), ("phosphorus", r"Phosphorus"), ("omega3", r"Omega-3"), ("omega6", r"Omega-6")]
# 건식 사료가 아닌 것 (습식·간식·용품·묶음)
BRIT_NOT_DRY = re.compile(r"pouch|fillets|mousse|paste|snack|pate|loaf|soup|gravy|jelly|box|calendar|toy|cube|bowl|barrel|stick|treat|chew|can\b|value-pack|multipack|sausage|plate|with-raw|meaty", re.I)


def parse_brit(page: str, url: str) -> dict | None:
    t = text_of(page)
    h1 = re.search(r"<h1[^>]*>([\s\S]*?)</h1>", page)
    i = t.find("Analytical components")
    if not h1 or i < 0:
        return None
    facts = t[i : i + 600]
    nutrition: dict[str, float] = {}
    for key, label in BRIT_GA:
        m = re.search(r"(?:" + label + r")\s*(\d+(?:\.\d+)?)\s*%", facts, re.I)
        if m:
            nutrition[key] = float(m.group(1))
    if not all(k in nutrition for k in ("protein", "fat", "moisture")):
        nutrition = {}
    me = re.search(r"Metabolizable energy:?\s*([\d\s.,]+?)\s*kcal/kg", facts, re.I)
    kcal = int(re.sub(r"[^\d]", "", me.group(1))) if me else None
    ing = None
    c = t.rfind("Composition ", 0, i)
    if c >= 0:
        end = t.find("Nutritional additives", c)
        text = t[c + len("Composition ") : end if 0 < end < i else i].strip()
        text = re.sub(r"^([A-Z]) ([a-z])", r"\1\2", text)  # 첫 글자를 크게 꾸민 페이지: "C hicken" → "Chicken"
        ing = text if text.count(",") >= 5 else None
    slug = url.rsplit("/", 1)[-1]
    return {
        "url": url,
        "brand": "브릿",
        "species": "cat" if re.search(r"-cat-", slug) else "dog",
        "name": text_of(h1.group(1)),
        "nutrition": nutrition or None,
        "ingredientsEn": ing,
        "kcal": kcal,
    }


def brit_catalog() -> list[dict]:
    sitemap = fetch(f"{BRIT}/en/sitemap_products.xml")
    urls = [u for u in re.findall(r"<loc>([^<]+)</loc>", sitemap)
            if re.match(rf"{BRIT}/en/products/brit-(care-(cat|dog)|premium-by-nature)-", u) and not BRIT_NOT_DRY.search(u.rsplit("/", 1)[-1])]
    print(f"  브릿 상품 페이지 {len(urls)}개를 읽습니다", file=sys.stderr)
    rows = []
    for u in urls:
        r = parse_brit(fetch(u), u)
        if r and r["nutrition"]:
            rows.append(r)
    return rows


# 브릿: 우리말 이름과 공식 주소의 '기능·대상' 낱말 묶음이 똑같아야 같은 제품으로 본다
# (단백질 이름은 공식 주소에 없는 경우가 많아 비교하지 않는다. 대신 같은 묶음이 여럿이고 성분이 다르면 짝짓지 않는다)
BRIT_KO = [("스테럴라이즈드", "sterilized"), ("스테릴라이즈드", "sterilized"), ("중성화", "sterilized"), ("센서티브", "sensitive"),
           ("소화", "digestion"), ("인도어", "indoor"), ("스트레스", "stress"), ("다이어트", "weight"), ("체중", "weight"),
           ("라이트", "light"), ("요로", "urinary"), ("유리너리", "urinary"), ("키튼", "kitten"), ("주니어", "junior"), ("퍼피", "junior"),
           ("시니어", "senior"), ("스포츠", "sport"), ("헤어", "haircare"), ("피모", "haircare"), ("인섹트", "insect"), ("곤충", "insect"),
           ("하이포알러제닉", "hypoallergenic"), ("저알러지", "hypoallergenic"), ("액티비티", "activity"), ("그레인프리", "grainfree"),
           ("스몰", "small"), ("소형", "small"), ("미디엄", "medium"), ("중형", "medium"), ("라지", "large"), ("대형", "large"),
           ("케어", "care"), ("프리미엄", "premium")]
BRIT_EN = [(r"sterili[sz]ed", "sterilized"), (r"sensitive", "sensitive"), (r"digestion", "digestion"), (r"indoor", "indoor"),
           (r"stress", "stress"), (r"weight", "weight"), (r"\blight\b", "light"), (r"urinary", "urinary"), (r"kitten", "kitten"),
           (r"junior|puppy", "junior"), (r"senior", "senior"), (r"\bsport\b", "sport"), (r"haircare|hair-skin|coat", "haircare"),
           (r"insect", "insect"), (r"hypoallergenic", "hypoallergenic"), (r"activity", "activity"), (r"grain-free", "grainfree"),
           (r"-s$|-s-m$|small", "small"), (r"-m$|medium", "medium"), (r"-l$|-l-xl$|-xl$|large", "large"),
           (r"brit-care", "care"), (r"brit-premium", "premium")]


def brit_words_ko(name: str) -> set[str]:
    rest = re.sub(r"\s+", "", name)
    out = set()
    for ko, en in BRIT_KO:
        if ko in rest:
            out.add(en)
            rest = rest.replace(ko, " ")
    # '요로케어' '다이어트 케어' 처럼 기능 뒤에 붙는 '케어'는 제품 줄(브릿 케어)이 아니다
    if "care" in out and not re.search(r"브릿\s*케어", name):
        out.discard("care")
    return out


def brit_words_en(url: str) -> set[str]:
    slug = re.sub(r"-\d+-kg-\d+(?:-\d+)?-k?g-for-free$", "", url.rsplit("/", 1)[-1])  # 덤 증정 묶음은 같은 제품
    return {w for pat, w in BRIT_EN if re.search(pat, slug)}


def score_brit(product: dict, cand: dict) -> float:
    return 1.0 if brit_words_ko(product["name"]) == brit_words_en(cand["url"]) else 0.0


# ---------- 쿠팡 상품명 ↔ 공식 상품 짝짓기 ----------

# 오리젠·아카나 공식 이름은 영어라서 쿠팡 한글 상품명을 영어 낱말로 바꿔 비교한다
KO_EN = {
    "오리지널": "original", "오리지날": "original", "퍼피": "puppy", "주니어": "junior", "시니어": "senior", "어덜트": "adult",
    "키튼": "kitten", "캣앤키튼": "catkitten", "피트앤트림": "fittrim", "식스피쉬": "sixfish", "식스피시": "sixfish",
    "툰드라": "tundra", "투드라": "tundra", "리저널레드": "regionalred", "가디언": "guardian", "아마징그레인": "amazinggrains",
    "스몰브리드": "small", "스몰": "small", "소형견": "small", "라지브리드": "large", "라지": "large", "대형견": "large",
    "그래스랜드": "grasslands", "와일드프레리": "wildprairie", "퍼시피카": "pacifica", "클래식레드": "classicred",
    "프레리폴트리": "prairiepoultry", "랜치랜드": "ranchlands", "와일드코스트": "wildcoast", "라이트앤핏": "lightfit",
    "라이트앤피트": "lightfit", "스포츠앤어질리티": "sportagility", "인도어": "indoor", "퍼스트피스트": "firstfeast",
    "홈스테드하베스트": "homesteadharvest", "블러드라인": "bloodline",
    # 나우: '피쉬' 레시피는 송어·연어·청어(Trout, Salmon & Herring) 제품
    "그레인프리": "grainfree", "피쉬": "herring",
}


def norm_en(s: str) -> str:
    return re.sub(r"[^a-z0-9]", "", s.lower())


def score_ko(product: dict, cand: dict) -> float:
    want = [w for w in (re.sub(r"(건식|습식)?사료$", "", t) for t in tokens(product["name"])) if w]
    hay = unify(cand["name"]).replace(" ", "").lower()
    want = [w for w in want if w.lower() not in ("힐스",)]
    return sum(1 for w in want if w.lower() in hay) / max(len(want), 1)


def score_both(product: dict, cand: dict) -> float:
    """로얄캐닌: 공식 이름은 짧고('인도어') 쿠팡 이름은 설명이 붙는다('인도어 변냄새감소').
    양쪽 방향으로 겹치는 비율의 평균이라 '인도어 롱헤어' 상품이 짧은 '인도어'로 잘못 가지 않는다."""
    brand = unify(product.get("brand") or "").replace(" ", "").lower()
    want = [w.lower() for w in (re.sub(r"(건식|습식)?사료$", "", t) for t in tokens(product["name"])) if w and w.lower() != brand]
    got = [w.lower() for w in tokens(cand["name"]) if w.lower() not in ("습식",)]
    if not want or not got:
        return 0.0
    mine = unify(product["name"]).replace(" ", "").lower()
    hay = unify(cand["name"]).replace(" ", "").lower()
    fwd = sum(1 for w in want if w in hay) / len(want)
    rev = sum(1 for w in got if w in mine) / len(got)
    # 공식 이름의 낱말이 하나라도 없으면 다른 제품이다 (예: '미니 덴탈 케어' ≠ '미니 라이트웨이트 케어')
    if rev < 1:
        return 0.0
    return (fwd + rev) / 2


def score_en(product: dict, cand: dict) -> float:
    # 우리말 이름은 띄어쓰기가 제각각이라 붙여 쓴 이름에서 긴 낱말부터 찾는다
    # (퍼피·시니어 같은 나이 표기는 tokens() 가 흔한 말로 빼므로 여기서 따로 잡는다)
    rest = re.sub(r"\s+", "", unify(product["name"]))
    words = []
    for ko in sorted(KO_EN, key=len, reverse=True):
        if ko in rest:
            words.append(KO_EN[ko])
            rest = rest.replace(ko, " ")
    for t in tokens(unify(product["name"])):
        if re.fullmatch(r"[A-Za-z0-9]+", t) and not re.fullmatch(r"\d+(kg|g)?", t.lower()):
            words.append(t.lower())
    if not words:
        return 0.0
    hay = norm_en(cand["name"] + " " + cand["url"].rsplit("/", 1)[-1])
    return sum(1 for w in words if w in hay) / len(words)


def prep(name: str) -> str:
    """'7+' 같은 나이 표기를 '7plus' 로 바꾼다 (덤 구성의 '+' 와 헷갈리지 않게)"""
    return re.sub(r"(\d+)\s*\+", r"\1plus", name)


def stages(text: str) -> set[str]:
    """이름·주소에서 대상 연령 (퍼피·키튼·시니어·7+·11+). 없으면 성견·성묘용으로 본다."""
    t = prep(text).lower()
    out = set()
    if re.search(r"퍼피|puppy|주니어|junior", t):
        out.add("puppy")
    if re.search(r"키튼|kitten", t) and not re.search(r"catkitten|cat-and-kitten|캣앤키튼", t):
        out.add("kitten")
    if re.search(r"시니어|senior|11plus|senior-11", t):
        out.add("senior")
    if re.search(r"7plus|mature", t):
        out.add("7plus")
    return out


def is_wet(text: str) -> bool:
    # '트레이더스'(판매처 이름)는 트레이(용기)가 아니다
    return bool(re.search(r"습식|캔|파우치|스튜|트레이(?!더스)|그레이비|canned|-tray|pouch|stew", text, re.I))


def best_match(product: dict, catalog: list[dict]) -> tuple[float, dict | None]:
    """가장 잘 맞는 공식 제품. 같은 점수의 후보가 여럿이고 성분이 서로 다르면(예: 맛만 다른 제품)
    어느 쪽인지 확실하지 않으므로 짝짓지 않는다."""
    species = "dog" if product["category"].startswith("dog") else "cat"
    brand = (product.get("brand") or "").replace(" ", "")
    want_stage = stages(product["name"])
    want_wet = is_wet(product["name"])
    product = {**product, "name": prep(product["name"])}
    scored: list[tuple[float, dict]] = []
    for c in catalog:
        if c["species"] != species or c["brand"] != brand:
            continue
        # 대상 연령과 건식·습식이 다르면 성분이 다른 제품이다
        if stages(c["name"] + " " + c["url"]) != want_stage or is_wet(c["name"] + " " + c["url"]) != want_wet:
            continue
        cp = {**c, "name": prep(c["name"])}
        s = score_brit(product, cp) if c["brand"] == "브릿" else score_en(product, cp) if c["brand"] in ("오리젠", "아카나", "now") else score_both(product, cp) if c["brand"] in ("로얄캐닌", "하림펫푸드", "네츄럴코어", *WRW_BRANDS.values()) else score_ko(product, cp)
        if s > 0:
            scored.append((s, c))
    if not scored:
        return (0.0, None)
    top = max(s for s, _ in scored)
    tied = [c for s, c in scored if s == top]
    facts = {json.dumps([c.get("nutrition"), c.get("dm"), c.get("ingredients") or c.get("ingredientsEn")], sort_keys=True, ensure_ascii=False) for c in tied}
    if len(facts) > 1 and brand in ("오리젠", "아카나", "now"):
        # 영어 이름 후보가 같은 점수로 여럿이면, 우리 이름에 없는 말이 가장 적은 후보 하나만 쓴다
        # (2026-12-02: '아카나 독 퍼피 레시피'가 Puppy Recipe / Puppy Large Breed / Puppy Small Breed 사이에서 못 정해졌다)
        # 가장 적은 후보가 둘 이상이면 여전히 정하지 않는다.
        extra = [(len(extra_en_words(product, c)), c) for c in tied]
        least = min(n for n, _ in extra)
        best = [c for n, c in extra if n == least]
        if len(best) == 1:
            return (top, best[0])
    if len(facts) > 1:
        return (0.0, None)
    return (top, tied[0])


EN_COMMON = {"dry", "dog", "dogs", "cat", "cats", "food", "recipe", "formula", "and", "for", "the", "with", "ap", "ori", "aca", "ns", "en", "html"}


def extra_en_words(product: dict, cand: dict) -> set[str]:
    """후보 영어 이름에서 우리 상품 이름(우리말→영어 낱말 포함)에 없는 낱말"""
    mine = norm_en(product["name"]) + "".join(v for k, v in KO_EN.items() if k in re.sub(r"\s+", "", unify(product["name"])))
    words = set(re.findall(r"[a-z0-9]+", (cand["name"] + " " + cand["url"].rsplit("/", 1)[-1]).lower())) - EN_COMMON
    return {w for w in words if w not in mine and not w.isdigit()}


def differs(a: dict | None, b: dict | None) -> list[str]:
    """두 성분표에서 0.5%p 넘게 다른 항목"""
    if not a or not b:
        return []
    return [k for k in a if k in b and a[k] is not None and b[k] is not None and abs(float(a[k]) - float(b[k])) > 0.5]


def looks_wet(p: dict) -> bool:
    n = p.get("nutrition") or {}
    return p["category"].endswith("food") and not is_wet(p["name"]) and ((n.get("protein") or 99) < 15 or (n.get("moisture") or 0) > 20)


def apply(p: dict, c: dict, prefer_official: bool = True) -> tuple[list[str], list[str]]:
    """채운 항목과, 국내 등록 성분표와 값이 달랐던 항목 (기본은 공식 값을 쓴다: 2026-11-26 결정)"""
    changed: list[str] = []
    conflicts: list[str] = []
    src = {"site": re.sub(r"https?://([^/]+).*", r"\1", c["url"]), "url": c["url"], "name": c["name"]}
    has_korean = bool(p.get("nutrition"))  # 어바웃펫(국내 등록 성분표)에서 가져온 값
    # 건식 사료에 습식 수치(단백질 15% 미만 또는 수분 20% 초과)가 들어 있으면 잘못 짝지어진 값이라 공식 값으로 바꾼다
    if has_korean and looks_wet(p):
        prefer_official = True
    if c.get("lang") == "en":
        src["lang"] = "en"
    # 단백질·지방·수분 중 하나라도 빠진 공식 값은 쓰지 않는다 (일부만 읽힌 값이 온전한 국내 값을 덮어쓰지 않게)
    # 단, 성분 수치가 아예 없는 상품에는 단백질·지방만 있어도 쓴다 (2026-12-02: 로얄캐닌 코리아는 수분을 거의 적지 않아
    # 수치를 하나도 못 채우고 있었다. 수분이 없으면 수분 제외 계산은 하지 않고, 화면은 열량 기준(1,000kcal당)으로 보여 준다)
    if c.get("nutrition") and not p.get("nutrition") and all(c["nutrition"].get(k) is not None for k in ("protein", "fat")) and c["nutrition"].get("moisture") is None:
        p["nutrition"] = c["nutrition"]
        p.pop("nutritionDm", None)
        p["nutritionSource"] = src
        changed.append("보증 성분(수분 표기 없음)")
    elif c.get("nutrition") and all(c["nutrition"].get(k) is not None for k in ("protein", "fat", "moisture")):
        diff = differs(p.get("nutrition"), c["nutrition"])
        conflicts = [f"{k} 국내 {p['nutrition'][k]} / 공식 {c['nutrition'][k]}" for k in diff]
        if diff and not prefer_official:
            pass
        else:
            p["nutrition"] = c["nutrition"]
            p.pop("nutritionDm", None)
            p["nutritionSource"] = src
            changed.append("보증 성분")
    if c.get("dm") and (not has_korean or prefer_official):
        # 힐스는 수분 제외 '평균값'만 공개한다. 국내 포장 표기값이 이미 있으면 그쪽을 둔다.
        p["nutritionDm"] = c["dm"]
        p["nutritionSource"] = src
        changed.append("수분 제외 성분")
    if c.get("kcal") and (not p.get("kcal") or prefer_official):
        p["kcal"] = c["kcal"]
        changed.append("칼로리")
    if c.get("ingredients"):
        p["ingredients"] = c["ingredients"]
        p["ingredientSource"] = {**src, "ordered": True}
        changed.append("원재료")
    if c.get("ingredientsEn"):
        p["ingredientsEn"] = c["ingredientsEn"]
    if c.get("note") and not p.get("note"):
        p["note"] = c["note"]
    return changed, conflicts


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--refresh", action="store_true")
    ap.add_argument("--overwrite", action="store_true")
    ap.add_argument("--prefer-korean", action="store_true", help="국내 등록 성분표와 다르면 국내 값을 그대로 두기 (기본은 공식 값)")
    args = ap.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stderr.reconfigure(encoding="utf-8")

    doc = json.loads(PRODUCTS.read_text(encoding="utf-8"))
    brands = {(p.get("brand") or "").replace(" ", "") for p in doc["products"]}
    catalog: list[dict] = []
    try:
        if "힐스" in brands:
            catalog += cached("hills", hills_catalog, args.refresh)
        if brands & {"오리젠", "아카나"}:
            catalog += cached("champion", champion_catalog, args.refresh)
        if "로얄캐닌" in brands:
            # 2026-12-02 영문 보증 성분을 읽도록 바꿔 이름을 바꿨다 (예전 목록을 한 번 새로 받는다)
            catalog += cached("royalcanin2", royalcanin_catalog, args.refresh)
        if "하림펫푸드" in brands:
            catalog += cached("harim", harim_catalog, args.refresh)
        if "네츄럴코어" in brands:
            catalog += cached("naturalcore2", naturalcore_catalog, args.refresh)  # 2026-12-02 베네 추가로 새로 받는다
        if brands & set(WRW_BRANDS.values()):
            catalog += cached("wooriwa", wooriwa_catalog, args.refresh)
        if "now" in brands:
            catalog += cached("now", now_catalog, args.refresh)
        if "브릿" in brands:
            catalog += cached("brit", brit_catalog, args.refresh)
    except Blocked as e:
        print(f"[중단] {e}", file=sys.stderr)
        return 2
    print(f"공식 상품 {len(catalog)}개와 비교합니다.\n")

    done = 0
    review: list[dict] = []
    for p in doc["products"]:
        if p["category"].rsplit("-", 1)[-1] not in ("food", "supplement"):  # 공식 사료 목록이라 간식·용품에는 쓰지 않는다
            continue
        manual = bool(p.get("nutrition")) and not p.get("ingredientSource") and not p.get("nutritionSource")
        if manual and not args.overwrite:
            continue
        # 관리자가 [성분 지우기]했거나 같은 제품인지 확인 중인 상품은 건드리지 않는다
        if p.get("ingredientBlocked") or p.get("ingredientHold"):
            continue
        s, c = best_match(p, catalog)
        if not c or s < 0.6:
            continue
        print(f"✓ {p['id']} {p['name']}\n    = {c['name']}  (일치도 {s:.0%})\n    {c['url']}")
        if not args.dry_run:
            changed, conflicts = apply(p, c, not args.prefer_korean)
            print(f"    채움: {', '.join(changed) or '없음'}")
            if conflicts:
                print(f"    ⚠ 국내 등록 성분표와 다름 ({'국내 값 유지' if args.prefer_korean else '공식 값 사용'}): {'; '.join(conflicts)}")
                review.append({"id": p["id"], "name": p["name"], "official": c["url"], "diff": conflicts})
            done += 1 if changed else 0

    # 교차 확인: 두 출처의 값이 달랐던 상품을 남겨 사람이 볼 수 있게 한다
    if not args.dry_run:
        (CACHE / "conflicts.json").write_text(json.dumps(review, ensure_ascii=False, indent=1), encoding="utf-8")
    if not args.dry_run and done:
        PRODUCTS.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
        print(f"\n{done}개 저장: data/products.json")
    elif not done:
        print("공식 성분표로 채울 상품이 없습니다." if not args.dry_run else "")
    return 0


if __name__ == "__main__":
    sys.exit(main())
