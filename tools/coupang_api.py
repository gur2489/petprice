"""쿠팡 파트너스 오픈 API 클라이언트 (표준 라이브러리만 사용).

키는 환경 변수로만 받는다. 저장소나 코드에 키를 적지 않는다.
  COUPANG_ACCESS_KEY, COUPANG_SECRET_KEY   (GitHub Actions에서는 Secrets로 넣는다)

직접 확인:
  python tools/coupang_api.py ping                 키가 맞는지 확인 (검색 1회)
  python tools/coupang_api.py search "오리젠 오리지널"  검색 결과 보기
"""

from __future__ import annotations

import hashlib
import hmac
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass

DOMAIN = "https://api-gateway.coupang.com"
BASE = "/v2/providers/affiliate_open_api/apis/openapi"
SEARCH_LIMIT = 10  # 검색 API가 한 번에 돌려주는 최대 상품 수
MIN_INTERVAL = 1.5  # 호출 간격(초). 쿠팡 호출 한도(분당 수십 회)보다 넉넉하게 둔다.


class ApiError(Exception):
    pass


class RateLimited(ApiError):
    pass


def keys() -> tuple[str, str] | None:
    ak = os.environ.get("COUPANG_ACCESS_KEY", "").strip()
    sk = os.environ.get("COUPANG_SECRET_KEY", "").strip()
    return (ak, sk) if ak and sk else None


def authorization(method: str, path_with_query: str, access_key: str, secret_key: str, now: float | None = None) -> str:
    """쿠팡 HMAC 서명 헤더. 메시지 = 서명시각(UTC, yymmddTHHMMSSZ) + 메서드 + 경로 + 쿼리(물음표 제외)."""
    path, _, query = path_with_query.partition("?")
    signed = time.strftime("%y%m%dT%H%M%SZ", time.gmtime(now))
    message = signed + method + path + query
    sig = hmac.new(secret_key.encode(), message.encode(), hashlib.sha256).hexdigest()
    return f"CEA algorithm=HmacSHA256, access-key={access_key}, signed-date={signed}, signature={sig}"


@dataclass
class Item:
    """검색 결과 한 줄 (쿠팡 상품의 한 옵션 = vendorItem)"""

    product_id: str
    item_id: str | None
    vendor_item_id: str | None
    name: str
    price: int
    image: str
    url: str  # 파트너스 추적이 붙은 상품 주소
    rocket: bool
    free_shipping: bool
    category: str | None
    rank: int


def _ids_from_url(url: str) -> tuple[str | None, str | None, str | None]:
    q = urllib.parse.parse_qs(urllib.parse.urlparse(url).query)
    pid = (q.get("pageKey") or [None])[0]
    if not pid:
        m = re.search(r"/products/(\d+)", url)
        pid = m.group(1) if m else None
    return pid, (q.get("itemId") or [None])[0], (q.get("vendorItemId") or [None])[0]


class Client:
    def __init__(self, access_key: str, secret_key: str, sub_id: str | None = None):
        self.ak, self.sk = access_key, secret_key
        self.sub_id = sub_id or os.environ.get("COUPANG_SUB_ID") or None
        self._last = 0.0
        self.calls = 0

    @classmethod
    def from_env(cls) -> "Client | None":
        k = keys()
        return cls(*k) if k else None

    def _request(self, method: str, path_with_query: str, body: dict | None = None) -> dict:
        for attempt in range(4):
            wait = MIN_INTERVAL - (time.time() - self._last)
            if wait > 0:
                time.sleep(wait)
            self._last = time.time()
            self.calls += 1
            data = json.dumps(body).encode() if body is not None else None
            req = urllib.request.Request(DOMAIN + path_with_query, data=data, method=method)
            req.add_header("Authorization", authorization(method, path_with_query, self.ak, self.sk))
            req.add_header("Content-Type", "application/json;charset=UTF-8")
            try:
                with urllib.request.urlopen(req, timeout=30) as r:
                    res = json.loads(r.read().decode("utf-8"))
            except urllib.error.HTTPError as e:
                text = e.read().decode("utf-8", "replace")[:300]
                if e.code == 429 or "limit" in text.lower():
                    if attempt < 3:
                        time.sleep(30 * (attempt + 1))
                        continue
                    raise RateLimited(f"호출 한도 초과: {text}") from e
                if e.code in (401, 403):
                    raise ApiError(f"인증 실패({e.code}). 키를 확인하세요: {text}") from e
                if e.code >= 500 and attempt < 3:
                    time.sleep(5 * (attempt + 1))
                    continue
                raise ApiError(f"HTTP {e.code}: {text}") from e
            except urllib.error.URLError as e:
                if attempt < 3:
                    time.sleep(5 * (attempt + 1))
                    continue
                raise ApiError(f"연결 실패: {e}") from e
            if str(res.get("rCode", "0")) != "0":
                msg = res.get("rMessage") or res
                if "limit" in str(msg).lower() and attempt < 3:
                    time.sleep(30 * (attempt + 1))
                    continue
                raise ApiError(f"쿠팡 응답 오류: {msg}")
            return res
        raise ApiError("재시도 횟수 초과")

    def search(self, keyword: str, limit: int = SEARCH_LIMIT) -> list[Item]:
        # 쿠팡 검색어는 50자까지 (넘으면 오류가 나서 전체 수집이 멈춘다)
        params = {"keyword": keyword.strip()[:50], "limit": str(min(limit, SEARCH_LIMIT))}
        if self.sub_id:
            params["subId"] = self.sub_id
        res = self._request("GET", f"{BASE}/products/search?{urllib.parse.urlencode(params)}")
        data = res.get("data") or {}
        out = []
        for i, d in enumerate(data.get("productData") or []):
            pid, item_id, vendor_item_id = _ids_from_url(d.get("productUrl", ""))
            out.append(
                Item(
                    product_id=str(d.get("productId") or pid or ""),
                    item_id=item_id,
                    vendor_item_id=vendor_item_id,
                    name=d.get("productName", ""),
                    price=int(d.get("productPrice") or 0),
                    image=d.get("productImage", ""),
                    url=d.get("productUrl", ""),
                    rocket=bool(d.get("isRocket")),
                    free_shipping=bool(d.get("isFreeShipping")),
                    category=d.get("categoryName"),
                    rank=int(d.get("rank") or i + 1),
                )
            )
        return out

    def deeplinks(self, urls: list[str]) -> dict[str, str]:
        """쿠팡 상품 주소 → 짧은 파트너스 링크(https://link.coupang.com/a/xxxx). 한 번에 최대 20개."""
        out: dict[str, str] = {}
        for i in range(0, len(urls), 20):
            body = {"coupangUrls": urls[i : i + 20]}
            if self.sub_id:
                body["subId"] = self.sub_id
            res = self._request("POST", f"{BASE}/v1/deeplink", body)
            for d in res.get("data") or []:
                if d.get("shortenUrl"):
                    out[d.get("originalUrl")] = d["shortenUrl"]
        return out


def product_page_url(item: Item) -> str:
    """검색 결과 옵션을 가리키는 일반 쿠팡 상품 주소 (딥링크 변환용)"""
    q = {k: v for k, v in (("itemId", item.item_id), ("vendorItemId", item.vendor_item_id)) if v}
    return f"https://www.coupang.com/vp/products/{item.product_id}" + (f"?{urllib.parse.urlencode(q)}" if q else "")


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    client = Client.from_env()
    if not client:
        print("COUPANG_ACCESS_KEY, COUPANG_SECRET_KEY 환경 변수가 없습니다.")
        return 1
    cmd = sys.argv[1] if len(sys.argv) > 1 else "ping"
    keyword = " ".join(sys.argv[2:]) or "강아지 사료"
    items = client.search(keyword)
    if cmd == "ping":
        print(f"연결 성공: '{keyword}' 검색 결과 {len(items)}개")
        return 0
    for it in items:
        print(f"{it.rank:>2}. {it.price:>9,}원 {'🚀' if it.rocket else '  '} {it.name}")
        print(f"     product={it.product_id} item={it.item_id} vendorItem={it.vendor_item_id} [{it.category}]")
    return 0


if __name__ == "__main__":
    sys.exit(main())
