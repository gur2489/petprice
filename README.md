# petprice

쿠팡 반려동물 사료·영양제의 성분 비교 사이트. 쿠팡 파트너스 API 승인 후에는 쿠팡 가격 추이도 보여 준다.
기획은 [docs/PLAN.md](docs/PLAN.md) 참고. 사이트: https://petprice.pages.dev

## 구조

```
data/
  products.json   사이트에 보이는 쿠팡 상품 목록 (파트너스 링크, 성분표)
  coupang.json    쿠팡 파트너스 분류 링크·배너
  prices.json     쿠팡 API로 매일 기록한 가격 (수집기가 자동으로 만든다)
tools/
  coupang_api.py      쿠팡 파트너스 API 클라이언트 (HMAC 서명, 검색, 딥링크)
  collect_prices.py   매일 가격 기록
  coupang_add.py      API로 상품 찾아 등록
  fill_ingredients.py 성분표·이미지 자동 채우기
web/              Next.js 정적 사이트 (빌드할 때 data/를 읽는다)
.github/workflows/deploy.yml          main에 web/ 또는 data/가 바뀌면 빌드해서 Cloudflare Pages에 배포
.github/workflows/collect-prices.yml  매일 06:00(한국) 가격 기록 → 커밋 → 배포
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
  "coupangUrl": null,                 // (선택) 쿠팡 상품 주소. 적으면 가격 수집이 이 옵션으로 정확히 연결된다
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

## 쿠팡 가격 수집 (API 키만 넣으면 동작)

1. GitHub 저장소 → Settings → Secrets and variables → Actions 에 `COUPANG_ACCESS_KEY`, `COUPANG_SECRET_KEY` 등록
2. Actions → collect-prices → Run workflow 로 첫 수집 (이후 매일 06:00 자동)

키가 없으면 수집 작업은 아무것도 하지 않고 정상 종료한다. 사이트도 `data/prices.json`이 없으면 가격 화면을 숨긴다.

- 쿠팡 API는 지금 가격만 주므로 추이는 매일 쌓은 기록으로 만든다. 1일차 현재가·100g당 가격, 7일차 "N일 최저가",
  14일차 저점/고점 판정, 30일차 "평균보다 n% 싸요"가 차례로 켜진다.
- 상품과 쿠팡 옵션은 상품명 검색으로 자동 연결된다(`coupang.linkedBy: "auto"`). Actions 로그의 "자동 연결" 목록을 확인하고,
  틀린 상품은 `coupang` 항목을 지우고 `coupangUrl`에 쿠팡 상품 주소를 적는다.
- 상품 등록: `python tools/coupang_add.py --category dog-food "로얄캐닌 미니 인도어"` → `python tools/fill_ingredients.py`
- 한꺼번에 등록: `data/coupang-keywords.json`(분류별 검색어)에 검색어를 넣고 `python tools/coupang_add.py --file data/coupang-keywords.json --dry-run`으로 후보 확인 → `--dry-run` 빼고 실행. 이미 쓴 검색어는 건너뛴다.
- 가격 알림(준비만 됨): [docs/PRICE_ALERTS.md](docs/PRICE_ALERTS.md)
- 키 확인: `python tools/coupang_api.py ping` (환경 변수에 키가 있어야 함)

## 실행

```bash
cd web
npm ci
npm run dev      # 개발 서버
npm run build    # out/ 에 정적 사이트 생성
```
