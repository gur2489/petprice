"""어바웃펫(aboutpet.co.kr) 수집 모듈.

두 가지 페이지를 다룬다.
- 카테고리 목록 (/shop/getScateGoodsList): 상품 수백 개의 가격을 요청 몇 번으로 받는다. 매일 수집에 쓴다.
- 상품 상세 (/goods/indexGoodsDetail): 상품 하나의 상세 정보. 필요할 때만 쓴다.

페이지 구조가 바뀌면 parse 함수가 ParseError를 던진다.
"""

from __future__ import annotations

import html
import re

SELLER = "aboutpet"
BASE = "https://aboutpet.co.kr"
LIST_URL = BASE + "/shop/getScateGoodsList"
PRODUCT_URL = BASE + "/goods/indexGoodsDetail?goodsId={id}"

# 한 번에 받을 목록 크기. page 파라미터는 페이지 번호가 아니라 시작 위치(오프셋)다.
LIST_ROWS = 300

DOG, CAT = "12564", "12565"

# (우리 분류, 대분류, 중분류, 소분류) — 2026-11-20 사이트맵·목록 응답으로 확인
CATEGORIES: list[tuple[str, str, str, str]] = [
    # 강아지 사료 (중분류 12569)
    *[("dog-food", DOG, "12569", leaf) for leaf in (
        "100000179", "100000299", "100000300", "100000301", "100000302",
        "14247", "12586", "12583", "12587", "100000310", "12589",
    )],
    # 강아지 영양제 (중분류 12572 중 영양제 소분류만. 귀·치아 용품, 해충방지, 검사키트 제외)
    *[("dog-supplement", DOG, "12572", leaf) for leaf in (
        "12601", "12602", "12603", "12604", "12605", "13996",
    )],
    # 고양이 사료 (중분류 12673)
    *[("cat-food", CAT, "12673", leaf) for leaf in (
        "12696", "12686", "12694", "13329", "12697",
    )],
    # 고양이 영양제 (중분류 100000311)
    *[("cat-supplement", CAT, "100000311", leaf) for leaf in (
        "12713", "12714", "14000", "12744", "12745", "12717", "12716", "12718", "12715",
    )],
]

NOT_FOUND_MARKER = "요청하신 페이지를 찾을 수 없습니다"


class ParseError(Exception):
    pass


class NotFound(Exception):
    pass


def list_request(large: str, mid: str, leaf: str, offset: int) -> dict:
    """카테고리 목록 요청의 POST 본문."""
    return {
        "dispClsfNo": leaf,
        "cateCdL": large,
        "cateCdM": mid,
        "order": "APET",
        "page": offset,
        "rows": LIST_ROWS,
    }


_ITEM_RE = re.compile(r'<div class="gd-item[^"]*"([^>]*)>', re.S)
_ATTR_RE = re.compile(r'data-([a-z-]+)="([^"]*)"')
_THUMB_RE = re.compile(r'<img class="thumb-img" src="([^"]+)"')


def parse_list(page: str) -> tuple[int, list[dict]]:
    """카테고리 목록 응답에서 (전체 상품 수, 상품 목록)을 추출한다."""
    total = re.search(r"var goodsCount = '(\d+)'", page)
    if total is None:
        raise ParseError("상품 수(goodsCount)를 찾지 못함")

    items = []
    matches = list(_ITEM_RE.finditer(page))
    for i, m in enumerate(matches):
        a = dict(_ATTR_RE.findall(m.group(1)))
        # 이 상품 칸(다음 상품 칸 전까지) 안의 썸네일 주소
        block = page[m.end() : matches[i + 1].start() if i + 1 < len(matches) else len(page)]
        thumb = _THUMB_RE.search(block)
        if not a.get("goodsid"):
            continue
        list_price = _int_or_none(a.get("price"))
        sale_price = _int_or_none(a.get("discountprice")) or list_price
        if sale_price is None:
            raise ParseError(f"가격 없음: {a.get('goodsid')}")
        stars = _float_or_none(a.get("goodsstarsavgcnt"))
        items.append({
            "id": a["goodsid"],
            "title": html.unescape(a.get("productname", "")).strip(),
            "brand": html.unescape(a.get("brandname", "")).strip() or None,
            "price": sale_price,
            "list_price": list_price,
            "sold_out": a.get("soldoutyn") == "Y",
            "review_count": _int_or_none(a.get("scorecnt")),
            # 10점 만점 값이라 화면의 별점(5점 만점)에 맞춰 나눈다
            "rating": round(stars / 2, 2) if stars is not None else None,
            # 이미지는 복사하지 않고 쇼핑몰 썸네일 주소만 저장한다
            "image": html.unescape(thumb.group(1)) if thumb else None,
        })
    return int(total.group(1)), items


def product_url(seller_product_id: str) -> str:
    return PRODUCT_URL.format(id=seller_product_id)


def parse_product(page: str) -> dict:
    """상품 상세 페이지 HTML에서 정보를 추출한다."""
    if NOT_FOUND_MARKER in page and "digitalData.productInfo" not in page:
        raise NotFound()

    sale_price = _search(r'discount_price:\s*"(\d+)"', page) or _search(
        r'"price":\s*"(\d+)"', page
    )
    if sale_price is None:
        raise ParseError("판매가를 찾지 못함")

    # 원가(정가). 할인율 계산식 안의 두 번째 숫자가 원가다.
    list_price = _search(r'parseInt\("\d+"\)\s*\*\s*100\)\s*/\s*parseInt\("(\d+)"\)', page)
    title = _search(r'<meta property="og:title" content="([^"]*)"', page)
    sold_out = _search(r"productSoldOut:\s*'([YN])'", page)

    return {
        "title": html.unescape(title).strip() if title else None,
        "brand": _search(r'brand_name:\s*"([^"]*)"', page),
        "category": _search(r'"category":\s*"([^"]*)"', page),
        "price": int(sale_price),
        "list_price": int(list_price) if list_price else None,
        "sold_out": None if sold_out is None else sold_out == "Y",
        "review_count": _int_or_none(_search(r"productReviewCount:\s*'(\d+)'", page)),
        "rating": _float_or_none(_search(r"productScore:\s*'([\d.]+)'", page)),
        # ITEM(단품) 이외(옵션·세트)는 가격이 옵션마다 다를 수 있다.
        "product_type": _search(r"goodsCstrtTpCd=(\w+)", page),
    }


def _search(pattern: str, text: str) -> str | None:
    m = re.search(pattern, text)
    return m.group(1) if m else None


def _int_or_none(v: str | None) -> int | None:
    return int(v) if v not in (None, "") else None


def _float_or_none(v: str | None) -> float | None:
    return float(v) if v not in (None, "") else None
