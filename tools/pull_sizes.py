"""관리자 확장 프로그램이 쿠팡 상품 페이지에서 확인해 저장한 총 중량을 상품 데이터에 넣는다 (매일 가격 수집 때 실행).

  python tools/pull_sizes.py            https://mnbap.com/api/sizes 에서 받아 data/products.json 에 반영
  python tools/pull_sizes.py --dry-run  반영할 것만 보기

- 쿠팡 옵션 번호(vendorItemId)가 같은 상품에만 넣는다. 다른 옵션으로 연결이 바뀐 상품에는 넣지 않는다.
- 넣는 값: coupang.grams (총 중량 g), gramsSource "coupang-page", gramsAt (확인한 날)
"""

from __future__ import annotations

import argparse
import json
import sys
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from collect_prices import PRODUCTS, save_products  # noqa: E402

API = "https://mnbap.com/api/sizes"
UA = "MnbapBot/0.1 (size sync; +https://mnbap.com)"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    try:
        with urllib.request.urlopen(urllib.request.Request(API, headers={"User-Agent": UA}), timeout=30) as r:
            items = json.loads(r.read().decode("utf-8")).get("items", [])
    except Exception as e:  # 서버가 잠시 안 되면 오늘은 건너뛴다
        print(f"::warning::용량 목록을 받지 못했어요: {e}")
        return 0
    sizes = {str(x["vendorItemId"]): x for x in items if 100 <= int(x.get("grams") or 0) <= 50_000}
    doc = json.loads(PRODUCTS.read_text(encoding="utf-8"))
    changed = 0
    for p in doc["products"]:
        c = p.get("coupang") or {}
        s = sizes.get(str(c.get("vendorItemId")))
        if not s or c.get("grams") == int(s["grams"]):
            continue
        print(f"✓ {p['id']} {p['name'][:40]} → {int(s['grams']):,}g")
        if not args.dry_run:
            c["grams"] = int(s["grams"])
            c["gramsSource"] = "coupang-page"
            c["gramsAt"] = str(s.get("readAt") or "")[:10]
        changed += 1
    if changed and not args.dry_run:
        save_products(doc)
    print(f"용량 반영 {changed}개")
    return 0


if __name__ == "__main__":
    sys.exit(main())
