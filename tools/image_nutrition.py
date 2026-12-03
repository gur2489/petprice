"""어바웃펫 상품 설명 이미지에 있는 등록성분량 표를 읽어 성분 수치를 채운다 (2026-12-03)

왜: 어바웃펫에서 같은 상품을 찾았는데 성분표가 글자가 아니라 상세 이미지로만 올라온 사료가 많다.

처음 채우기는 사람이(Claude Code 세션) 이미지를 직접 보고 읽어 data/image-nutrition.json 에 적는다.
새로 들어오는 상품은 tools/image_nutrition_api.py 가 Claude API 로 읽는다 (매일 성분 채우기 작업).

  python tools/image_nutrition.py fetch [개수]      대상 상품의 상세 이미지를 .cache/imgnut/<상품id>/ 에 받는다
  python tools/image_nutrition.py sheet <상품id>    이미지 전체를 한눈에 보는 그림 (세로 위치 눈금 포함)
  python tools/image_nutrition.py crop <상품id> <위> <아래>   원래 크기로 잘라 읽는다
  python tools/image_nutrition.py apply             읽은 값을 성분이 비어 있는 상품에만 넣는다

data/image-nutrition.json 한 줄 형식
  {"<상품id>": {"status": "ok", "goodsId": "...", "name": "표에 적힌 제품명", "nutrition": {...}, "kcal": 3500,
                "readBy": "manual", "readAt": "2026-12-03"}}
  status 가 "none" 이면 이미지에도 성분표가 없었다는 기록 (images 가 바뀌기 전에는 다시 보지 않는다)
  status 가 "skip" 이면 성분표는 있지만 쓰지 않은 것 (다른 맛 표, 글자가 흐림 등. reason 에 이유)

수집 원칙은 fill_ingredients.py 와 같다: robots.txt 허용 범위, 요청 사이 4초 이상, 차단 신호를 받으면 즉시 중단.
"""
from __future__ import annotations

import io
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import fill_ingredients as fi  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
PRODUCTS = ROOT / "data" / "products.json"
RECORD = ROOT / "data" / "image-nutrition.json"
CACHE = ROOT / ".cache" / "imgnut"
WIDTH = 900
FOOD = ("dog-food", "cat-food")
NUTRIENTS = ("protein", "fat", "fiber", "ash", "calcium", "phosphorus", "moisture", "omega3", "omega6")
# 사람이 잘못 옮겨 적었을 때 걸러내는 범위 (%)
RANGE = {"protein": (5, 70), "fat": (2, 40), "fiber": (0.1, 25), "ash": (1, 20), "calcium": (0.1, 5),
         "phosphorus": (0.1, 4), "moisture": (2, 85), "omega3": (0.05, 10), "omega6": (0.1, 10)}


def load_record() -> dict:
    return json.loads(RECORD.read_text(encoding="utf-8")) if RECORD.exists() else {}


def save_record(rec: dict) -> None:
    RECORD.write_text(json.dumps(dict(sorted(rec.items())), ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")


def products_doc() -> tuple[dict, str]:
    raw = PRODUCTS.read_text(encoding="utf-8")
    return json.loads(raw), raw


def targets(doc: dict, rec: dict) -> list[dict]:
    out = []
    for p in doc["products"]:
        if p["category"] not in FOOD or p.get("inactive") or (p.get("admin") or {}).get("inactive"):
            continue
        if (p.get("nutrition") or {}).get("protein") or not p.get("aboutpetId") or p["id"] in rec:
            continue
        out.append(p)
    return out


def detail_page(goods_id: str) -> tuple[str, str] | None:
    """상세 페이지 (묶음 상품은 본품 옵션의 상세)"""
    source = goods_id
    if goods_id.startswith("GP"):
        lst = fi.fetch(fi.BASE + "/goods/getPakGoodsList", {"goodsId": goods_id, "saleAmt": "0", "addPrcShowYn": "Y", "soldOutExceptYn": "N"})
        m = re.search(r"\b(GI\d{9})\b", lst)
        if not m:
            return None
        source = m.group(1)
    q = urllib.parse.urlencode({"goodsCstrtTpCd": "ITEM", "igdtInfoLnkYn": "Y", "isTwcCategory": "true", "goodsId": source,
                                "compGoodsId": "", "saleAmt": "0", "attrShowTpCd": "20", "dispTpNm": "일반"})
    return source, fi.fetch(f"{fi.BASE}/goods/getGoodsDetail?{q}")


def desc_images(page: str) -> list[str]:
    """상품 설명 영역의 이미지 주소 (PC·모바일에 같은 이미지가 두 번 나오면 한 번만)"""
    urls: list[str] = []
    for u in re.findall(r'<img[^>]+src="([^"]+)"', page):
        u = u.replace("&amp;", "&")
        if u.startswith("//"):
            u = "https:" + u
        if "prd-main-cdn.aboutpet.co.kr" not in u or "/goods_desc/" not in u and "/godo/" not in u and "/editor/" not in u:
            continue
        if u not in urls:
            urls.append(u)
    return urls


def fetch_image(url: str) -> bytes:
    wait = fi.DELAY - (time.time() - fi._last)
    if wait > 0:
        time.sleep(wait)
    fi._last = time.time()
    try:
        safe = urllib.parse.quote(url, safe=":/?&=%#~")  # 한글·공백이 든 파일 이름
        with urllib.request.urlopen(urllib.request.Request(safe, headers={"User-Agent": fi.UA}), timeout=60) as r:
            return r.read()
    except urllib.error.HTTPError as e:
        if e.code in (403, 429):
            raise fi.Blocked(f"HTTP {e.code} {url}") from e
        raise


def build_full(folder: Path, parts: list[bytes]) -> tuple[int, int]:
    from PIL import Image
    ims = []
    for b in parts:
        try:
            im = Image.open(io.BytesIO(b)).convert("RGB")
        except Exception:  # 깨진 이미지·지원하지 않는 형식은 건너뛴다
            continue
        if im.width < 300 or im.height < 50:
            continue
        ims.append(im.resize((WIDTH, round(im.height * WIDTH / im.width))))
    if not ims:
        return 0, 0
    height = sum(i.height for i in ims)
    full = Image.new("RGB", (WIDTH, height), "white")
    y = 0
    for i in ims:
        full.paste(i, (0, y))
        y += i.height
    full.save(folder / "full.png")
    return len(ims), height


def cmd_fetch(limit: int) -> int:
    doc, _ = products_doc()
    rec = load_record()
    todo = targets(doc, rec)
    print(f"대상 {len(todo)}개 중 {min(limit, len(todo))}개")
    manifest_path = CACHE / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else {}
    done = 0
    try:
        for p in todo:
            if done >= limit:
                break
            if p["id"] in manifest and (CACHE / p["id"] / "full.png").exists():
                continue
            folder = CACHE / p["id"]
            folder.mkdir(parents=True, exist_ok=True)
            got = detail_page(p["aboutpetId"])
            done += 1
            if not got:
                manifest[p["id"]] = {"goodsId": p["aboutpetId"], "images": [], "error": "상세 없음"}
                continue
            source, page = got
            m = re.search(r"품명 및 모델명</th>\s*<td>\s*([^<]*)", page)
            urls = desc_images(page)
            parts = []
            for u in urls:
                try:
                    parts.append(fetch_image(u))
                except fi.Blocked:
                    raise
                except Exception as e:  # 이미지 하나가 없어도 나머지는 읽는다
                    print(f"    이미지 실패 {u[-60:]}: {e}")
            n, h = build_full(folder, parts)
            manifest[p["id"]] = {"goodsId": source, "aboutpetId": p["aboutpetId"], "name": p["name"],
                                 "aboutpetName": fi.html.unescape(m.group(1)).strip() if m else None,
                                 "images": urls, "height": h}
            print(f"  {p['id']} {source} 이미지 {n}장 세로 {h}px  {p['name'][:40]}")
            manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")
    except fi.Blocked as e:
        print(f"차단 신호를 받아 멈춥니다: {e}")
    manifest_path.parent.mkdir(parents=True, exist_ok=True)
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")
    return 0


def cmd_sheet(pid: str) -> int:
    """긴 이미지를 여러 단으로 나눠 한 장에 놓는다. 1000px 마다 눈금과 숫자(천 단위)를 그린다"""
    from PIL import Image, ImageDraw, ImageFont
    full = Image.open(CACHE / pid / "full.png")
    W, H = full.size
    cols = max(1, min(8, -(-H // 2600)))
    h = -(-H // cols)
    sheet = Image.new("RGB", (W * cols + 20 * (cols - 1), h), "white")
    font = ImageFont.load_default(size=64)
    for i in range(cols):
        part = full.crop((0, i * h, W, min(H, (i + 1) * h))).copy()
        d = ImageDraw.Draw(part)
        for y in range((i * h // 1000 + 1) * 1000, min(H, (i + 1) * h), 1000):
            yy = y - i * h
            d.line((0, yy, W, yy), fill=(255, 0, 0), width=4)
            d.text((8, yy + 4), str(y // 1000), fill=(255, 0, 0), font=font, stroke_width=3, stroke_fill="white")
        sheet.paste(part, (i * (W + 20), 0))
    sheet.thumbnail((1900, 1900))
    out = CACHE / pid / "sheet.jpg"
    sheet.save(out, quality=85)
    print(out, f"세로 {H}px, {cols}단")
    return 0


def cmd_crop(pid: str, y0: int, y1: int) -> int:
    from PIL import Image
    full = Image.open(CACHE / pid / "full.png")
    out = CACHE / pid / f"crop_{y0}_{y1}.png"
    full.crop((0, max(0, y0), full.width, min(full.height, y1))).save(out)
    print(out)
    return 0


def check(entry: dict) -> list[str]:
    errs = []
    n = entry.get("nutrition") or {}
    if "protein" not in n or "fat" not in n:
        errs.append("단백질·지방 없음")
    for k, v in n.items():
        if k not in RANGE:
            errs.append(f"모르는 항목 {k}")
        elif not RANGE[k][0] <= v <= RANGE[k][1]:
            errs.append(f"{k} {v} 범위 밖")
    if sum(n.get(k, 0) for k in ("protein", "fat", "fiber", "ash", "moisture")) > 100:
        errs.append("합계 100% 넘음")
    if entry.get("kcal") is not None and not 2500 <= entry["kcal"] <= 5500:
        errs.append(f"열량 {entry['kcal']} 범위 밖")
    return errs


def cmd_apply() -> int:
    doc, raw = products_doc()
    rec = load_record()
    by_id = {p["id"]: p for p in doc["products"]}
    applied = 0
    for pid, e in rec.items():
        if e.get("status") != "ok":
            continue
        p = by_id.get(pid)
        if not p or (p.get("nutrition") or {}).get("protein") or p.get("ingredientBlocked"):
            continue  # 다른 출처(글자 성분표·공식 홈페이지)에 값이 생기면 그쪽을 쓴다. 관리자가 [성분 지우기]한 상품은 다시 넣지 않는다
        errs = check(e)
        if errs:
            print(f"  {pid} 넣지 않음: {', '.join(errs)}")
            continue
        p["nutrition"] = {k: e["nutrition"][k] for k in NUTRIENTS if k in e["nutrition"]}
        if e.get("kcal") and not p.get("kcal"):
            p["kcal"] = e["kcal"]
        src = {"site": "aboutpet-image", "url": f"{fi.BASE}/goods/indexGoodsDetail?goodsId={e['goodsId']}", "name": e.get("name") or p["name"]}
        p["nutritionSource"] = src
        if e.get("ingredients") and not p.get("ingredients"):
            p["ingredients"] = e["ingredients"]
            p["ingredientSource"] = {**src, "ordered": True}  # 표시사항의 원재료는 많이 든 순서
        applied += 1
    indent = 2 if raw.startswith('{\n  "') else None
    PRODUCTS.write_text(json.dumps(doc, ensure_ascii=False, indent=indent) + ("\n" if raw.endswith("\n") else ""),
                        encoding="utf-8", newline="\n")
    print(f"넣음 {applied}개")
    return 0


def cmd_record() -> int:
    """표준 입력의 {"상품id": {...}} 를 기록 파일에 더한다 (읽은 사람이 쓰는 명령)"""
    import datetime
    rec = load_record()
    new = json.loads(sys.stdin.read())
    manifest = json.loads((CACHE / "manifest.json").read_text(encoding="utf-8")) if (CACHE / "manifest.json").exists() else {}
    for pid, e in new.items():
        e.setdefault("goodsId", (manifest.get(pid) or {}).get("goodsId"))
        e.setdefault("images", (manifest.get(pid) or {}).get("images"))
        e.setdefault("readBy", "manual")
        e.setdefault("readAt", datetime.date.today().isoformat())
        if e.get("status") == "ok" and check(e):
            print(f"  {pid} 확인 필요: {', '.join(check(e))}")
        rec[pid] = e
    save_record(rec)
    print(f"기록 {len(new)}개 (전체 {len(rec)}개)")
    return 0


def main() -> int:
    a = sys.argv[1:]
    if a[:1] == ["record"]:
        return cmd_record()
    if a[:1] == ["fetch"]:
        return cmd_fetch(int(a[1]) if len(a) > 1 else 10)
    if a[:1] == ["sheet"] and len(a) == 2:
        return cmd_sheet(a[1])
    if a[:1] == ["crop"] and len(a) == 4:
        return cmd_crop(a[1], int(a[2]), int(a[3]))
    if a[:1] == ["apply"]:
        return cmd_apply()
    print(__doc__)
    return 1


if __name__ == "__main__":
    sys.exit(main())
