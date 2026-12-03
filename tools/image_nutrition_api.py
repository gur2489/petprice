"""새로 들어온 사료만 Claude API 로 어바웃펫 상세 이미지의 표시사항(등록성분량·원재료)을 읽는다 (2026-12-03)

처음 70개는 사람이(Claude Code 세션) 직접 읽었다 (tools/image_nutrition.py, data/image-nutrition.json).
이 도구는 그 뒤에 새로 생긴 대상만 읽는다. 결과는 같은 기록 파일에 readBy="api" 로 남고, apply 가 상품에 넣는다.

  python tools/image_nutrition_api.py auto [--limit 10]     기록에 없는 대상만 읽는다 (매일 성분 채우기 작업이 부른다)
  python tools/image_nutrition_api.py verify [--limit 5]    사람이 이미 읽은 상품을 다시 읽어 값이 같은지 비교만 한다 (기록·상품은 바꾸지 않음)

읽는 방법
  1. 상세 이미지를 세로로 이어 붙여 900px 폭으로 맞추고, 겹치게 조각낸다
  2. Claude Haiku 5.5 가 조각 중 등록성분량 표·원재료가 있는 조각 번호만 고른다 (값은 읽지 않는다. 싸다)
  3. Claude Opus 5.5 가 그 조각만 보고 표를 읽는다. 두 번 따로 읽어 숫자가 모두 같을 때만 쓴다
  4. 표에 적힌 제품명이 우리 상품과 같은 제품이라고 판단할 때만 "ok". 애매하면 "check"(넣지 않음), 표가 없으면 "none"
  5. 값 범위 검사(image_nutrition.check)를 통과해야 apply 가 넣는다

지키는 것
  - ANTHROPIC_API_KEY 가 없으면 아무것도 하지 않는다
  - 한 번 실행에 최대 --limit 개 (기본 10개). API 오류가 나면 그 자리에서 멈춘다 (기록에 남기지 않아 다음에 다시 시도)
  - 어바웃펫 요청 간격·차단 처리는 fill_ingredients 와 같다 (4초, 403·429·WAF 면 즉시 중단)
  - 쓴 토큰과 대략의 비용을 기록에 남기고 마지막에 합계를 출력한다
"""
from __future__ import annotations

import argparse
import base64
import datetime
import io
import json
import os
import re
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import fill_ingredients as fi  # noqa: E402
import image_nutrition as imn  # noqa: E402

LOCATE_MODEL = "claude-haiku-5-5"
READ_MODEL = "claude-opus-5-5"
# 달러 / 100만 토큰 (입력, 출력) — 비용 기록용 (2026-12 기준 표)
PRICE = {LOCATE_MODEL: (0.10, 0.50), READ_MODEL: (4.0, 20.0)}
SLICE_H = 1800
OVERLAP = 300
MAX_READ_SLICES = 4

NUM = {"anyOf": [{"type": "number"}, {"type": "null"}]}
READ_SCHEMA = {
    "type": "object",
    "properties": {
        "found": {"type": "boolean"},
        "labelName": {"anyOf": [{"type": "string"}, {"type": "null"}]},
        "match": {"type": "string", "enum": ["yes", "no", "unsure"]},
        "matchReason": {"type": "string"},
        **{k: NUM for k in imn.NUTRIENTS},
        "kcal": NUM,
        "ingredients": {"anyOf": [{"type": "string"}, {"type": "null"}]},
    },
    "required": ["found", "labelName", "match", "matchReason", *imn.NUTRIENTS, "kcal", "ingredients"],
    "additionalProperties": False,
}
LOCATE_SCHEMA = {
    "type": "object",
    "properties": {"analysis": {"type": "array", "items": {"type": "integer"}},
                   "other": {"type": "array", "items": {"type": "integer"}}},
    "required": ["analysis", "other"],
    "additionalProperties": False,
}

READ_PROMPT = """These images are consecutive slices of a Korean pet food product detail page (top to bottom).
Our product name: {name}
Name on the seller page: {seller}

Read the product's legal label values ("등록성분량" / "보증성분" / guaranteed analysis) exactly as printed.
Rules:
- Only report numbers you can read clearly. If a value is not printed or not clearly legible, use null. Never estimate or calculate.
- Percent values only (e.g. "조단백질 28% 이상" -> protein 28). calcium/phosphorus/omega3/omega6 also in %.
  Ignore "성분평균치"/typical analysis and per-kg vitamin/mineral amounts.
- kcal: metabolizable energy per kg (kcal/kg) only if printed. If printed per 100g, multiply by 10. Otherwise null.
- If the page shows tables for several products/flavors/sizes, use only the one that is the same product as ours.
  If you cannot tell which one, set match "unsure".
- match: "yes" if the table clearly belongs to the same product as ours (same line, life stage, flavor).
  Many labels print no product name: then judge from the page itself (headings, package photos, product name near the table)
  and the seller page name. If the page is about a single product and that product is ours, answer "yes".
  "no" if it is clearly a different product (other flavor, other line, wet vs dry, a treat/supplement).
  "unsure" only if the page covers several products/flavors and you cannot tell which table is ours.
- ingredients: the ingredient list (원료/원재료/사용한 원료의 명칭) copied verbatim in Korean, or null if not shown or not fully legible.
- found: false if there is no guaranteed-analysis table at all in these slices."""

LOCATE_PROMPT = """These {n} images are consecutive slices (numbered 0 to {last}, top to bottom) of a Korean pet food product detail page.
analysis: slice numbers that show the product's guaranteed analysis / registered nutrient values
  (등록성분량, 보증성분, 조단백질 … % 이상, 조지방, 수분 …), most likely first.
other: slice numbers that show only its ingredient list (원료, 원재료, 사용한 원료의 명칭) or calories (kcal/kg).
Use empty lists if nothing is found."""


def b64png(im) -> dict:
    buf = io.BytesIO()
    im.save(buf, format="PNG", optimize=True)
    return {"type": "image", "source": {"type": "base64", "media_type": "image/png", "data": base64.standard_b64encode(buf.getvalue()).decode()}}


def slices(full) -> list:
    out, y = [], 0
    while y < full.height:
        out.append(full.crop((0, y, full.width, min(full.height, y + SLICE_H))))
        if y + SLICE_H >= full.height:
            break
        y += SLICE_H - OVERLAP
    return out


class Meter:
    def __init__(self) -> None:
        self.usd = 0.0
        self.calls = 0

    def add(self, model: str, usage) -> float:
        pin, pout = PRICE[model]
        cost = (usage.input_tokens * pin + usage.output_tokens * pout) / 1_000_000
        self.usd += cost
        self.calls += 1
        return cost


def ask(client, meter: Meter, model: str, content: list, schema: dict, effort: str) -> tuple[dict, float]:
    kwargs = dict(model=model, max_tokens=16000, messages=[{"role": "user", "content": content}],
                  output_config={"effort": effort, "format": {"type": "json_schema", "schema": schema}})
    if model == READ_MODEL:
        # 안전 분류기가 드물게 거절하면 같은 요청을 다른 모델로 이어 받는다 (서버 쪽 fallback)
        r = client.beta.messages.create(betas=["server-side-fallback-2026-07-01"], fallbacks="default", **kwargs)
    else:
        r = client.messages.create(**kwargs)
    cost = meter.add(model, r.usage)
    if r.stop_reason in ("refusal", "max_tokens"):
        raise RuntimeError(f"{model} stop_reason={r.stop_reason}")
    text = next(b.text for b in r.content if b.type == "text")
    return json.loads(text), cost


def read_product(client, meter: Meter, p: dict) -> dict:
    """한 상품을 읽어 기록 한 줄을 돌려준다 (API 오류는 그대로 올린다)"""
    from PIL import Image

    got = imn.detail_page(p["aboutpetId"])
    if not got:
        return {"status": "none", "reason": "어바웃펫 상세 페이지 없음", "images": []}
    source, page = got
    m = re.search(r"품명 및 모델명</th>\s*<td>\s*([^<]*)", page)
    seller = fi.html.unescape(m.group(1)).strip() if m else ""
    urls = imn.desc_images(page)
    base = {"goodsId": source, "images": urls}
    if not urls:
        return {**base, "status": "none", "reason": "어바웃펫 상세에 상품 설명 이미지가 없음"}
    parts = []
    for u in urls:
        try:
            parts.append(imn.fetch_image(u))
        except fi.Blocked:
            raise
        except Exception as e:  # 이미지 하나가 없어도 나머지는 읽는다
            print(f"    이미지 실패 {u[-60:]}: {e}")
    with tempfile.TemporaryDirectory() as tmp:
        n, h = imn.build_full(Path(tmp), parts)
        if not n:
            return {**base, "status": "none", "reason": "읽을 수 있는 이미지가 없음"}
        full = Image.open(Path(tmp) / "full.png").convert("RGB")
        full.load()
    sl = slices(full)
    cost = 0.0

    def locate(model: str, imgs: list) -> list[int]:
        nonlocal cost
        loc, c = ask(client, meter, model, [*map(b64png, imgs), {"type": "text", "text": LOCATE_PROMPT.format(n=len(imgs), last=len(imgs) - 1)}],
                     LOCATE_SCHEMA, "low")
        cost += c
        ana = [i for i in dict.fromkeys(loc["analysis"]) if 0 <= i < len(sl)][:2]
        # 표가 조각 경계에 걸칠 수 있어 바로 아래 조각도 함께 읽는다
        pick = list(dict.fromkeys(j for i in ana for j in (i, i + 1) if j < len(sl)))[:MAX_READ_SLICES]
        pick += [i for i in dict.fromkeys(loc["other"]) if 0 <= i < len(sl) and i not in pick][: MAX_READ_SLICES - len(pick)]
        return sorted(pick) if ana else []

    def read(pick: list[int]) -> list[dict]:
        nonlocal cost
        content = [*[b64png(sl[i]) for i in pick],
                   {"type": "text", "text": READ_PROMPT.format(name=p["name"], seller=seller)}]
        out = []
        for _ in range(2):
            r, c = ask(client, meter, READ_MODEL, content, READ_SCHEMA, "medium")
            cost += c
            out.append(r)
        return out

    pick = locate(LOCATE_MODEL, sl)
    reads = read(pick) if pick else []
    if not reads or not any(r["found"] and r.get("protein") is not None for r in reads):
        # 싼 모델이 위치를 못 맞혔을 수 있다: Opus 가 절반 크기 조각으로 한 번 더 찾는다
        half = [im.resize((im.width // 2, im.height // 2)) for im in sl]
        pick2 = locate(READ_MODEL, half)
        if pick2 and pick2 != pick:
            pick, reads = pick2, read(pick2)
    if not reads:
        return {**base, "status": "none", "reason": "이미지에서 등록성분량 표를 찾지 못함 (API)", "apiCostUsd": round(cost, 4)}
    a, b = reads
    nut = lambda r: {k: r[k] for k in imn.NUTRIENTS if r.get(k) is not None}  # noqa: E731
    out = {**base, "slices": pick, "apiCostUsd": round(cost, 4)}  # 비용은 여기까지 합계
    if not a["found"] and not b["found"]:
        return {**out, "status": "none", "reason": "표가 있다고 고른 조각에서 등록성분량을 읽지 못함 (API)"}
    if nut(a) != nut(b) or a.get("kcal") != b.get("kcal") or a["found"] != b["found"]:
        return {**out, "status": "check", "reason": "두 번 읽은 값이 다름", "reads": [nut(a), nut(b)]}
    entry = {**out, "name": a.get("labelName") or p["name"], "nutrition": nut(a)}
    if a.get("kcal"):
        entry["kcal"] = a["kcal"]
    if a.get("ingredients") and a.get("ingredients") == b.get("ingredients"):
        entry["ingredients"] = a["ingredients"]
    if a["match"] != "yes" or b["match"] != "yes":
        return {**entry, "status": "check", "reason": f"같은 제품인지 확실하지 않음: {a['matchReason']}"}
    errs = imn.check(entry)
    if errs:
        return {**entry, "status": "check", "reason": "값 범위 검사 실패: " + ", ".join(errs)}
    return {**entry, "status": "ok"}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("mode", choices=["auto", "verify"])
    ap.add_argument("--ids", default=os.environ.get("MNBAP_IMG_IDS") or "", help="verify: 이 상품들만 (쉼표로 구분)")
    ap.add_argument("--limit", type=int, default=int(os.environ.get("MNBAP_IMG_LIMIT") or 10))
    args = ap.parse_args()
    if not os.environ.get("ANTHROPIC_API_KEY"):
        print("ANTHROPIC_API_KEY 가 없어 건너뜁니다")
        return 0
    import anthropic

    client = anthropic.Anthropic()
    meter = Meter()
    doc, _ = imn.products_doc()
    rec = imn.load_record()
    if args.mode == "auto":
        todo = imn.targets(doc, rec)
    else:
        by_id = {p["id"]: p for p in doc["products"]}
        done = [by_id[k] for k, v in rec.items() if v.get("status") == "ok" and v.get("readBy") == "manual" and k in by_id]
        step = max(1, len(done) // max(1, args.limit))  # 여러 브랜드가 섞이게 고르게 뽑는다
        todo = done[::step]
        if args.ids:
            todo = [by_id[i] for i in args.ids.split(",") if i in by_id]
    todo = todo[: args.limit]
    print(f"{args.mode}: {len(todo)}개 읽기")
    today = datetime.date.today().isoformat()
    same = 0
    try:
        for p in todo:
            e = read_product(client, meter, p)
            e.update({"readBy": "api", "readAt": today})
            print(f"  {p['id']} {e['status']} ${e.get('apiCostUsd', 0):.3f} 조각 {e.get('slices')} {p['name'][:40]}  {e.get('reason', '')}")
            if args.mode == "auto":
                rec[p["id"]] = e
                imn.save_record(rec)
                continue
            m = rec[p["id"]]
            mine = {k: v for k, v in (m.get("nutrition") or {}).items()}
            theirs = e.get("nutrition") or {}
            ok = e["status"] == "ok" and mine == theirs and (m.get("kcal") or None) == (e.get("kcal") or None)
            same += ok
            if not ok:
                print(f"    사람: {mine} kcal={m.get('kcal')}\n    API : {theirs} kcal={e.get('kcal')} ({e['status']})")
    except fi.Blocked as e:
        print(f"차단 신호를 받아 멈춥니다: {e}")
    except Exception as e:  # API 오류 등: 기록하지 않고 멈춘다 (다음 실행에서 다시)
        print(f"오류로 멈춥니다: {type(e).__name__}: {e}")
    if args.mode == "verify":
        print(f"사람과 값이 완전히 같음: {same}/{len(todo)}")
    print(f"API 호출 {meter.calls}번, 대략 비용 ${meter.usd:.3f}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
