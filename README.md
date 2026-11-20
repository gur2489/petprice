# petprice

쿠팡 반려동물 사료·영양제의 성분 비교 사이트. 쿠팡 파트너스 API 승인 후에는 쿠팡 가격 추이도 보여 준다.
기획은 [docs/PLAN.md](docs/PLAN.md) 참고. 사이트: https://petprice.pages.dev

## 구조

```
data/
  products.json   사이트에 보이는 쿠팡 상품 목록 (파트너스 링크, 성분표)
  coupang.json    쿠팡 파트너스 분류 링크·배너
web/              Next.js 정적 사이트 (빌드할 때 data/를 읽는다)
.github/workflows/deploy.yml   main에 web/ 또는 data/가 바뀌면 빌드해서 Cloudflare Pages에 배포
```

## 상품 추가 (쿠팡 API 승인 전)

`data/products.json`의 `products`에 항목을 추가한다.

```json
{
  "id": "iPhWbQza44",                 // 파트너스 링크 끝부분
  "category": "dog-food",             // dog-food, dog-supplement, cat-food, cat-supplement
  "brand": "오리젠",
  "name": "오리젠 오리지널 독 6kg",
  "link": "https://link.coupang.com/a/iPhWbQza44",
  "image": null,                      // 파트너스가 제공하는 상품 이미지 주소 (선택)
  "coupangProductId": null,           // API 승인 후 가격 수집에 쓸 쿠팡 상품 ID
  "nutrition": { "protein": 38, "fat": 18, "fiber": 5, "ash": 8, "moisture": 12,
                 "calcium": 1.4, "phosphorus": 1.1, "omega3": 1, "omega6": 3 },
  "ingredients": "닭고기, 칠면조, ...",  // 원료 구성 (표기 순서 그대로)
  "age": "전연령",
  "origin": "미국",
  "note": "글루코사민 1400mg/kg 이상"   // 기타 성분
}
```

`nutrition`은 포장에 적힌 **제품 표기 함량(%)**을 넣는다. 수분 제외 함량과 탄수화물은 사이트가 계산한다.

### 성분표·이미지 자동 채우기

상품명·링크만 넣고 성분 칸과 `image`를 비워 두면, 아래 도구가 어바웃펫에서 같은 제품을 이름으로 찾아
브랜드 등록 성분표와 썸네일 주소를 채운다. 가격은 가져오지 않고, 이미지는 파일을 복사하지 않고 주소만 저장한다.
어떤 제품과 짝지어졌는지는 `ingredientSource`, `imageSource`에 남는다. 권리자의 삭제 요청이 오면 즉시 내린다.

```bash
python tools/fill_ingredients.py --dry-run   # 짝짓기 결과만 확인
python tools/fill_ingredients.py             # 채워서 저장
```

자동으로 가져온 원료 목록은 표기 순서가 섞여 있는 경우가 있어서, 사이트는 그 상품의 "주원료 TOP 5"를 보여 주지 않는다.
순서가 중요한 상품은 쿠팡 상세페이지 성분표 캡처로 직접 입력하고 `ingredientSource`를 지운다.

## 실행

```bash
cd web
npm ci
npm run dev      # 개발 서버
npm run build    # out/ 에 정적 사이트 생성
```
