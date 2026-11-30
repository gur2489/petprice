"""data/ 의 JSON 파일이 깨지지 않았는지 검사한다 (커밋 전에 모든 작업이 부른다).

- JSON 으로 읽히는지
- git 충돌 표시(<<<<<<< ======= >>>>>>>)가 남아 있지 않은지
- products.json: 상품 id 가 겹치지 않는지, 필수 항목(id·category·name·link)이 있는지

깨진 파일이 있으면 1을 돌려준다 → 작업은 커밋하지 않고 실패로 끝난다 (2026-11-30: 수집 작업이 충돌 표시째로
products.json 을 올려 사이트 빌드와 다음 수집이 깨질 뻔한 일이 있었다).
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"
MARKER = re.compile(r"^(<<<<<<< |=======$|>>>>>>> )", re.M)


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    bad: list[str] = []
    for f in sorted(DATA.glob("*.json")):
        text = f.read_text(encoding="utf-8")
        if MARKER.search(text):
            bad.append(f"{f.name}: git 충돌 표시가 남아 있음")
            continue
        try:
            doc = json.loads(text)
        except ValueError as e:
            bad.append(f"{f.name}: JSON 으로 읽히지 않음 ({e})")
            continue
        if f.name == "products.json":
            items = doc.get("products") if isinstance(doc, dict) else None
            if not isinstance(items, list) or not items:
                bad.append("products.json: 상품 목록이 비었거나 형식이 다름")
                continue
            ids = [p.get("id") for p in items]
            if len(ids) != len(set(ids)):
                bad.append("products.json: 상품 id 가 겹침")
            missing = [p.get("id") for p in items if not all(p.get(k) for k in ("id", "category", "name", "link"))]
            if missing:
                bad.append(f"products.json: 필수 항목이 빠진 상품 {missing[:5]}")
    if bad:
        for b in bad:
            print(f"::error::{b}")
        return 1
    print("data/ 검사 통과")
    return 0


if __name__ == "__main__":
    sys.exit(main())
