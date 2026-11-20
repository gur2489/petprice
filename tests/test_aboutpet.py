import unittest

from collector.sellers import aboutpet

# 실제 페이지에서 파서가 읽는 부분만 흉내 낸 최소 HTML
PRODUCT_SAMPLE = """
<meta property="og:title" content="테스트 사료 &amp; 간식 2kg">
<script>
digitalData.productInfo = {
    "name": "테스트 사료 & 간식 2kg",
    "id": "GI000000001",
    "category": "강아지 / 사료 / 건식사료",
    "brand": "테스트브랜드",
    "price": "17600"
};
var brazeEventProperties = {
    brand_name: "테스트브랜드",
    discount_price: "17600",
    discount_rate: Math.floor(100 - ((parseInt("17600") * 100) / parseInt("28000"))),
    price: "28000",
};
var data = { productReviewCount: '6', productScore: '4.9', productSoldOut: 'N' };
var thisParam = "goodsCstrtTpCd=ITEM&igdtInfoLnkYn=Y&goodsId=GI000000001";
</script>
"""

LIST_SAMPLE = """
<script>
var goodsCount = '2';
</script>
<div class="gd-item  amplitudeMainData airbridge"
     data-idx="0" data-goodsid="GP000000001" data-productname="테스트 사료 &amp; 3kg"
     data-brandid="1" data-brandname="브랜드A" data-price="30000" data-discountprice="24000"
     data-soldoutyn="N" data-scorecnt="12" data-goodsstarsavgcnt="9.2">
  <a class="gd-link" href="/goods/indexGoodsDetail?goodsId=GP000000001">
    <div class="gd-thumb">
      <img class="thumb-img" src="https://img.example.com/goods/GP000000001/a.jpg?type=f&amp;w=288" alt="">
    </div>
  </a>
</div>
<div class="gd-item  amplitudeMainData airbridge"
     data-idx="1" data-goodsid="GI000000002" data-productname="테스트 영양제"
     data-brandname="" data-price="15000" data-discountprice=""
     data-soldoutyn="Y" data-scorecnt="" data-goodsstarsavgcnt="">
</div>
"""


class ParseProductTest(unittest.TestCase):
    def test_parse_fields(self):
        info = aboutpet.parse_product(PRODUCT_SAMPLE)
        self.assertEqual(info["title"], "테스트 사료 & 간식 2kg")
        self.assertEqual(info["brand"], "테스트브랜드")
        self.assertEqual(info["category"], "강아지 / 사료 / 건식사료")
        self.assertEqual(info["price"], 17600)
        self.assertEqual(info["list_price"], 28000)
        self.assertIs(info["sold_out"], False)
        self.assertEqual(info["review_count"], 6)
        self.assertEqual(info["rating"], 4.9)
        self.assertEqual(info["product_type"], "ITEM")

    def test_not_found(self):
        with self.assertRaises(aboutpet.NotFound):
            aboutpet.parse_product("<p>요청하신 페이지를 찾을 수 없습니다.</p>")

    def test_missing_price(self):
        with self.assertRaises(aboutpet.ParseError):
            aboutpet.parse_product("<html>구조가 바뀐 페이지</html>")


class ParseListTest(unittest.TestCase):
    def test_parse_items(self):
        total, items = aboutpet.parse_list(LIST_SAMPLE)
        self.assertEqual(total, 2)
        self.assertEqual(len(items), 2)
        a, b = items
        self.assertEqual(a["id"], "GP000000001")
        self.assertEqual(a["title"], "테스트 사료 & 3kg")
        self.assertEqual(a["brand"], "브랜드A")
        self.assertEqual(a["price"], 24000)
        self.assertEqual(a["list_price"], 30000)
        self.assertIs(a["sold_out"], False)
        self.assertEqual(a["review_count"], 12)
        self.assertEqual(a["rating"], 4.6)
        self.assertEqual(a["image"], "https://img.example.com/goods/GP000000001/a.jpg?type=f&w=288")
        # 다음 상품의 이미지를 잘못 가져오지 않는다
        self.assertIsNone(b["image"])
        # 할인가가 비어 있으면 정가를 판매가로 쓴다
        self.assertEqual(b["price"], 15000)
        self.assertIsNone(b["brand"])
        self.assertIs(b["sold_out"], True)
        self.assertIsNone(b["review_count"])
        self.assertIsNone(b["rating"])

    def test_structure_changed(self):
        with self.assertRaises(aboutpet.ParseError):
            aboutpet.parse_list("<html>구조가 바뀐 목록</html>")

    def test_categories_are_unique(self):
        leaves = [c[3] for c in aboutpet.CATEGORIES]
        self.assertEqual(len(leaves), len(set(leaves)))


if __name__ == "__main__":
    unittest.main()
