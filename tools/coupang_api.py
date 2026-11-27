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
import datetime as dt
from dataclasses import dataclass
from pathlib import Path

DOMAIN = "https://api-gateway.coupang.com"
BASE = "/v2/providers/affiliate_open_api/apis/openapi"
SEARCH_LIMIT = 10  # 검색 API가 한 번에 돌려주는 최대 상품 수
MIN_INTERVAL = 2.0  # 호출 간격(초): 한 실행이 아무리 빨라도 1분에 30회를 넘지 못한다

# 쿠팡 파트너스 공식 답변 (2026-11-28): 검색 API 1분당 50회, 모든 API 합쳐 1분당 100회, 리포트 API 1시간당 500회.
# 넘으면 경고와 함께 24시간 막히고, 경고가 3번 쌓이면 이용이 제한된다 (2026-11-27 경고 1회 받음 → 남은 기회 2번).
# 상품 정보는 하루 단위로 바뀌므로 자주 부를 필요가 없다.
# 경고 1회의 원인: 가격 수집(GitHub)과 시험 실행(로컬)이 동시에 돌아 합쳐서 1분에 50회를 넘음.
# '절대 넘지 않는다'를 위해 겹겹이 막는다:
# 1) 쿠팡 API는 GitHub 작업에서만 부른다. GitHub 작업은 한 번에 하나만 돈다(concurrency: collect-prices).
#    로컬에서 부르면 GitHub 작업과 동시에 돌 수 있어 막는다 (꼭 필요하면 MNBAP_LOCAL_COUPANG=1, GitHub 작업이 돌지 않을 때만)
# 2) 공식 한도의 60%만 쓴다: 검색 1분 30회, 전체 1분 60회. 최근 1분 호출을 data/coupang-api-usage.json 에 남겨 함께 센다
# 3) 호출 사이 최소 2초 → 한 실행은 구조상 1분에 30회를 넘을 수 없다
# 4) 한 번 실행에 최대 2,500회 (무언가 잘못돼 계속 부르는 일을 막는다)
# 5) 한도 초과·403·429 응답을 받으면 다시 시도하지 않고 바로 멈추고, 풀리는 시각을 data/coupang-api-block.json 에 남겨
#    그때까지는 어떤 실행도 쿠팡 API를 부르지 않는다 (작업이 실패해도 이 기록은 커밋된다: 워크플로 if: always())
# 6) GitHub 작업이 새로 시작하면 첫 호출 전에 61초 쉰다: 바로 앞 작업이 마지막 1분에 부른 기록이 커밋되지 못했어도
#    (작업 시간 초과 등) 두 작업의 호출이 같은 1분에 겹치지 않는다
# 7) 파트너스 링크 만들기(deeplink)는 상품 주소를 1분에 30개까지만 (공식 답변의 '링크 생성 1분 50회'가 API에도
#    해당하는지 확실하지 않아 그 기준도 넘지 않게 한다)
# 8) 작업 마감 시각(MNBAP_DEADLINE, 워크플로가 정함)이 지나면 더 부르지 않는다: 작업이 시간 초과로 강제 종료되면
#    차단·사용 기록이 커밋되지 못할 수 있어, 그 전에 스스로 멈춘다
DATA = Path(__file__).resolve().parent.parent / "data"
USAGE_FILE = DATA / "coupang-api-usage.json"
BLOCK_FILE = DATA / "coupang-api-block.json"
SEARCH_PER_MIN = min(int(os.environ.get("COUPANG_SEARCH_PER_MIN") or 30), 30)  # 환경 변수로도 30을 넘길 수 없다
ALL_PER_MIN = min(int(os.environ.get("COUPANG_ALL_PER_MIN") or 60), 60)
RUN_CAP = 2500
LINKS_PER_MIN = 30  # 링크 만들기: 1분에 상품 주소 30개
COLD_START = 61  # 새 작업의 첫 호출 전 쉬는 시간(초)


def _where_ok() -> str | None:
    """쿠팡 API를 불러도 되는 곳인지. 안 되면 이유"""
    if os.environ.get("GITHUB_ACTIONS") == "true" or os.environ.get("MNBAP_LOCAL_COUPANG") == "1":
        return None
    return "쿠팡 API는 GitHub 작업에서만 부릅니다 (로컬과 동시에 돌면 한도를 넘을 수 있어요). GitHub Actions에서 실행해 주세요"
KST = dt.timezone(dt.timedelta(hours=9))
LIMIT_TEXT = re.compile(r"사용\s*횟수|초과|limit|too many", re.I)


class ApiError(Exception):
    pass


class RateLimited(ApiError):
    """쿠팡 한도에 걸렸거나, 이번 시간 검색 몫을 다 써서 더 부르지 않는다. 받은 쪽은 여기까지 한 일만 저장하고 멈춘다."""


def blocked_until() -> dt.datetime | None:
    try:
        until = dt.datetime.fromisoformat(json.loads(BLOCK_FILE.read_text(encoding="utf-8"))["until"])
    except (OSError, ValueError, KeyError):
        return None
    return until if until > dt.datetime.now(KST) else None


def _usage() -> dict:
    """최근 1분 호출 시각 {"search": [...], "all": [...], "link": [...], "run": 작업 번호}. link 는 링크로 만든 상품 주소 하나당 한 번"""
    try:
        u = json.loads(USAGE_FILE.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        u = {}
    if not isinstance(u, dict):  # 예전 형식(검색 시각 목록)
        u = {}
    now = time.time()
    out: dict = {k: [t for t in u.get(k, []) if isinstance(t, (int, float)) and now - t < 60] for k in ("search", "all", "link")}
    out["run"] = u.get("run")
    return out


def _run_id() -> str:
    return f"{os.environ.get('GITHUB_RUN_ID', 'local')}-{os.environ.get('GITHUB_RUN_ATTEMPT', '1')}"


def _cold_start() -> None:
    """이 작업에서 처음 부르는 거면 61초 쉰다 (같은 작업 안의 다음 프로그램들은 사용 기록 파일로 이어서 센다)"""
    u = _usage()
    if u.get("run") == _run_id():
        return
    print(f"(쿠팡 API: 앞 작업과 1분이 겹치지 않게 {COLD_START}초 쉬고 시작합니다)", flush=True)
    time.sleep(COLD_START)
    u = _usage()
    u["run"] = _run_id()
    USAGE_FILE.write_text(json.dumps(u) + "\n", encoding="utf-8", newline="\n")


def _deadline_passed() -> bool:
    d = os.environ.get("MNBAP_DEADLINE")
    return bool(d and d.isdigit() and time.time() > int(d))


def searches_left() -> int:
    """지금 1분 안에 더 할 수 있는 검색 수 (막혀 있으면 0)"""
    return 0 if blocked_until() else max(SEARCH_PER_MIN - len(_usage()["search"]), 0)


def _wait_for_room(search: bool, links: int = 0) -> None:
    """1분 몫이 찼으면 빌 때까지 기다린다 (다른 실행이 동시에 부르고 있어도 함께 센다)"""
    while True:
        u = _usage()
        full = [k for k, cap, need in (("all", ALL_PER_MIN, 1), ("search", SEARCH_PER_MIN, 1 if search else 0), ("link", LINKS_PER_MIN, links))
                if need and len(u[k]) + need > cap]
        if not full:
            return
        wait = max(60 - (time.time() - min(u[k][0] for k in full)), 0.5)
        time.sleep(min(wait + 0.5, 61))


def _note_call(search: bool, links: int = 0) -> None:
    u = _usage()
    now = round(time.time(), 2)
    u["all"].append(now)
    if search:
        u["search"].append(now)
    u["link"].extend([now] * links)
    u["run"] = _run_id()
    USAGE_FILE.write_text(json.dumps(u) + "\n", encoding="utf-8", newline="\n")


def _note_block(message: str) -> None:
    m = re.search(r"(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})", message)
    # 풀리는 시각이 적혀 있지 않으면 쿠팡 안내대로 24시간 뒤로 본다 (짧게 잡았다가 다시 부르면 경고가 쌓인다)
    until = dt.datetime.fromisoformat(m.group(1)).replace(tzinfo=KST) if m else dt.datetime.now(KST) + dt.timedelta(hours=24)
    BLOCK_FILE.write_text(json.dumps({"until": until.isoformat(), "message": message[:300]}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")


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


def items_from(rows: list[dict]) -> list[Item]:
    out = []
    for i, d in enumerate(rows):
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
        # 검색 API 한도(1분 50회)에 드는 호출. 인기 상품(bestcategories)도 상품 API라 함께 센다
        counted = "/products/search" in path_with_query or "/products/bestcategories/" in path_with_query
        links = len((body or {}).get("coupangUrls") or [])
        where = _where_ok()
        if where:
            raise RateLimited(where)
        until = blocked_until()
        if until:
            raise RateLimited(f"쿠팡 API가 {until:%m-%d %H:%M}까지 막혀 있어 부르지 않습니다")
        _cold_start()
        for attempt in range(4):
            # 재시도할 때도 매번 다시 확인한다
            until = blocked_until()
            if until:
                raise RateLimited(f"쿠팡 API가 {until:%m-%d %H:%M}까지 막혀 있어 부르지 않습니다")
            if self.calls >= RUN_CAP:
                raise RateLimited(f"이번 실행의 호출 상한({RUN_CAP}회)에 이르러 멈춥니다")
            if _deadline_passed():
                raise RateLimited("작업 마감 시각이 지나 더 부르지 않습니다 (남은 일은 다음 실행에서)")
            _wait_for_room(counted, links)
            wait = MIN_INTERVAL - (time.time() - self._last)
            if wait > 0:
                time.sleep(wait)
            self._last = time.time()
            self.calls += 1
            _note_call(counted, links)
            data = json.dumps(body).encode() if body is not None else None
            req = urllib.request.Request(DOMAIN + path_with_query, data=data, method=method)
            req.add_header("Authorization", authorization(method, path_with_query, self.ak, self.sk))
            req.add_header("Content-Type", "application/json;charset=UTF-8")
            try:
                with urllib.request.urlopen(req, timeout=30) as r:
                    res = json.loads(r.read().decode("utf-8"))
            except urllib.error.HTTPError as e:
                text = e.read().decode("utf-8", "replace")[:300]
                if e.code in (403, 429) or LIMIT_TEXT.search(text):
                    # 한도 초과(403·429 포함)는 다시 시도하지 않고, 풀리는 시각(없으면 24시간 뒤)까지 모든 호출을 막는다
                    _note_block(text)
                    raise RateLimited(f"쿠팡 호출 한도 초과 또는 거부({e.code}): {text}") from e
                if e.code == 401:
                    raise ApiError(f"인증 실패({e.code}). 키를 확인하세요: {text}") from e
                if e.code >= 500 and attempt < 3:
                    time.sleep(5 * (attempt + 1))
                    continue
                raise ApiError(f"HTTP {e.code}: {text}") from e
            except (urllib.error.URLError, TimeoutError, ConnectionError) as e:  # 응답을 읽다 시간이 지나도 다시 시도 (호출은 이미 셈)
                if attempt < 3:
                    time.sleep(5 * (attempt + 1))
                    continue
                raise ApiError(f"연결 실패: {e}") from e
            if str(res.get("rCode", "0")) != "0":
                msg = str(res.get("rMessage") or res)
                if LIMIT_TEXT.search(msg):
                    _note_block(msg)
                    raise RateLimited(f"쿠팡 호출 한도 초과: {msg}")
                raise ApiError(f"쿠팡 응답 오류: {msg}")
            return res
        raise ApiError("재시도 횟수 초과")

    def search(self, keyword: str, limit: int = SEARCH_LIMIT) -> list[Item]:
        # 쿠팡 검색어는 50자까지 (넘으면 오류가 나서 전체 수집이 멈춘다)
        params = {"keyword": keyword.strip()[:50], "limit": str(min(limit, SEARCH_LIMIT))}
        if self.sub_id:
            params["subId"] = self.sub_id
        res = self._request("GET", f"{BASE}/products/search?{urllib.parse.urlencode(params)}")
        return items_from((res.get("data") or {}).get("productData") or [])

    def best(self, category_id: int, limit: int = 100) -> list[Item]:
        """쿠팡 분야별 인기 상품 (예: 1029 반려동물용품)"""
        res = self._request("GET", f"{BASE}/products/bestcategories/{category_id}?limit={limit}")
        return items_from(res.get("data") or [])

    def deeplinks(self, urls: list[str]) -> dict[str, str]:
        """쿠팡 상품 주소 → 짧은 파트너스 링크(https://link.coupang.com/a/xxxx). 한 번에 10개씩 (1분 30개 몫 안에서)."""
        out: dict[str, str] = {}
        for i in range(0, len(urls), 10):
            body = {"coupangUrls": urls[i : i + 10]}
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
