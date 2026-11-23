"""브랜드 공식 홈페이지에서 성분을 채운다 (성분이 글자로 공개되어 있고 robots.txt 가 허용하는 곳만).

  python tools/fill_official.py --dry-run     짝지어지는 결과만 보기
  python tools/fill_official.py              채워서 data/products.json 저장
  python tools/fill_official.py --refresh    공식 사이트 목록을 새로 받기 (기본은 7일 캐시)
  python tools/fill_official.py --overwrite  직접 옮겨 적은 성분표도 덮어쓰기 (기본은 건드리지 않음)

출처
  - 힐스 (www.hillspet.co.kr): 한글 원재료(표기 순서), 수분 제외 '평균' 영양 성분, 칼로리
  - 오리젠·아카나 (apac.orijenpetfoods.com, apac.acana.com): 포장과 같은 보증 성분, 칼로리, 영어 원재료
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
import urllib.request
import urllib.robotparser
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fill_ingredients import tokens, unify  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
PRODUCTS = ROOT / "data" / "products.json"
CACHE = ROOT / ".cache" / "official"
CACHE_DAYS = 7
UA = "PetPriceBot/0.1 (ingredient lookup; +https://petprice.pages.dev)"
DELAY = 2.0


class Blocked(Exception):
    pass


_robots: dict[str, urllib.robotparser.RobotFileParser] = {}
_last = 0.0


def allowed(url: str) -> bool:
    host = re.match(r"https?://[^/]+", url).group(0)
    if host not in _robots:
        rp = urllib.robotparser.RobotFileParser(host + "/robots.txt")
        try:
            rp.read()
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
}


def norm_en(s: str) -> str:
    return re.sub(r"[^a-z0-9]", "", s.lower())


def score_ko(product: dict, cand: dict) -> float:
    want = [w for w in (re.sub(r"(건식|습식)?사료$", "", t) for t in tokens(product["name"])) if w]
    hay = unify(cand["name"]).replace(" ", "").lower()
    want = [w for w in want if w.lower() not in ("힐스",)]
    return sum(1 for w in want if w.lower() in hay) / max(len(want), 1)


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
    return bool(re.search(r"습식|캔|파우치|스튜|트레이|그레이비|canned|-tray|pouch|stew", text, re.I))


def best_match(product: dict, catalog: list[dict]) -> tuple[float, dict | None]:
    species = "dog" if product["category"].startswith("dog") else "cat"
    brand = (product.get("brand") or "").replace(" ", "")
    want_stage = stages(product["name"])
    want_wet = is_wet(product["name"])
    product = {**product, "name": prep(product["name"])}
    best = (0.0, None)
    for c in catalog:
        if c["species"] != species or c["brand"] != brand:
            continue
        # 대상 연령과 건식·습식이 다르면 성분이 다른 제품이다
        if stages(c["name"] + " " + c["url"]) != want_stage or is_wet(c["name"] + " " + c["url"]) != want_wet:
            continue
        cp = {**c, "name": prep(c["name"])}
        s = score_en(product, cp) if c["brand"] in ("오리젠", "아카나") else score_ko(product, cp)
        # 점수가 같으면 이름이 짧은(덜 특수한) 쪽: 기본 라인업을 고른다
        if s > best[0] or (s == best[0] and best[1] and len(c["name"]) < len(best[1]["name"])):
            best = (s, c)
    return best


def differs(a: dict | None, b: dict | None) -> list[str]:
    """두 성분표에서 0.5%p 넘게 다른 항목"""
    if not a or not b:
        return []
    return [k for k in a if k in b and a[k] is not None and b[k] is not None and abs(float(a[k]) - float(b[k])) > 0.5]


def apply(p: dict, c: dict, prefer_official: bool) -> tuple[list[str], list[str]]:
    """채운 항목과, 국내 등록 성분표와 달라서 그대로 둔 항목"""
    changed: list[str] = []
    conflicts: list[str] = []
    src = {"site": re.sub(r"https?://([^/]+).*", r"\1", c["url"]), "url": c["url"], "name": c["name"]}
    has_korean = bool(p.get("nutrition"))  # 어바웃펫(국내 등록 성분표)에서 가져온 값
    if c.get("nutrition"):
        diff = differs(p.get("nutrition"), c["nutrition"])
        if diff and not prefer_official:
            conflicts = [f"{k} 국내 {p['nutrition'][k]} / 공식 {c['nutrition'][k]}" for k in diff]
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
    ap.add_argument("--prefer-official", action="store_true", help="국내 등록 성분표와 달라도 공식 값으로 바꾸기")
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
    except Blocked as e:
        print(f"[중단] {e}", file=sys.stderr)
        return 2
    print(f"공식 상품 {len(catalog)}개와 비교합니다.\n")

    done = 0
    for p in doc["products"]:
        manual = bool(p.get("nutrition")) and not p.get("ingredientSource") and not p.get("nutritionSource")
        if manual and not args.overwrite:
            continue
        s, c = best_match(p, catalog)
        if not c or s < 0.6:
            continue
        print(f"✓ {p['id']} {p['name']}\n    = {c['name']}  (일치도 {s:.0%})\n    {c['url']}")
        if not args.dry_run:
            changed, conflicts = apply(p, c, args.prefer_official)
            print(f"    채움: {', '.join(changed) or '없음'}")
            if conflicts:
                print(f"    ⚠ 국내 등록 성분표와 달라서 성분 수치는 그대로 둠: {'; '.join(conflicts)}")
            done += 1 if changed else 0

    if not args.dry_run and done:
        PRODUCTS.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
        print(f"\n{done}개 저장: data/products.json")
    elif not done:
        print("공식 성분표로 채울 상품이 없습니다." if not args.dry_run else "")
    return 0


if __name__ == "__main__":
    sys.exit(main())
