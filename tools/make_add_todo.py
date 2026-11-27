"""관리자 '상품 추가' 목록(data/add-todo.json)을 만든다. 쿠팡 API는 쓰지 않는다.

  python tools/make_add_todo.py

- catalog: 성분표가 있는 어바웃펫 목록 제품 중 아직 쿠팡에서 찾지 않은 것 (coupang_add.py --catalog 가 할 일과 같은 목록)
- queries: 쿠팡 기준으로 찾으려던 검색어 중 아직 쓰지 않은 것 (coupang_discover.py 가 할 일과 같은 목록)
각 항목에 쿠팡 검색 화면 주소를 붙인다. 관리자가 열어서 맞는 상품을 고르고, 확장 프로그램으로 [멍냥밥에 추가]를 누른다.
"""

from __future__ import annotations

import json
import sys
import urllib.parse
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from collect_prices import PRODUCTS  # noqa: E402
from coupang_add import CATALOG, TRIED, catalog_jobs  # noqa: E402
import coupang_discover as disc  # noqa: E402

OUT = PRODUCTS.parent / "add-todo.json"


def search_url(q: str) -> str:
    return "https://www.coupang.com/np/search?" + urllib.parse.urlencode({"q": q})


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    doc = json.loads(PRODUCTS.read_text(encoding="utf-8"))
    catalog = []
    if not CATALOG.exists() and OUT.exists():
        # 어바웃펫 목록 캐시가 없는 실행(서버 첫 실행 등)에서는 지난 목록을 그대로 둔다 (이미 등록한 제품만 뺀다)
        have = {p.get("aboutpetId") for p in doc["products"]}
        catalog = [c for c in json.loads(OUT.read_text(encoding="utf-8")).get("catalog", []) if c["aboutpetId"] not in have]
    elif CATALOG.exists():
        tried = set(json.loads(TRIED.read_text(encoding="utf-8"))) if TRIED.exists() else set()
        done = {p.get("aboutpetId") for p in doc["products"]} | tried
        for category, base, brand, c in catalog_jobs(done):
            catalog.append({"aboutpetId": c["id"], "brand": brand, "name": base, "category": category, "url": search_url(base)})
    used = json.loads(disc.DONE.read_text(encoding="utf-8")) if disc.DONE.exists() else {}
    queries = []
    for q in [*disc.GENERIC, *(f"{b} {s} 사료" for b in disc.brands_to_search(doc) for s in ("강아지", "고양이"))]:
        if q not in used:
            queries.append({"query": q, "url": search_url(q)})
    OUT.write_text(json.dumps({"catalog": catalog, "queries": queries}, ensure_ascii=False, indent=0) + "\n", encoding="utf-8", newline="\n")
    print(f"추가 후보: 성분표 있는 제품 {len(catalog)}개, 검색어 {len(queries)}개 → {OUT.name}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
