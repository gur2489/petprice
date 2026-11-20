# petprice

반려동물 사료·영양제 성분·가격 비교 서비스. 기획은 [docs/PLAN.md](docs/PLAN.md) 참고.

## 구조

```
collector/                 가격 수집기 (Python 표준 라이브러리만 사용)
  collect.py               하루 1회 실행되는 수집 진입점
  sellers/aboutpet.py      어바웃펫 카테고리 목록·상품 상세 파서, 수집 카테고리 목록
data/
  prices/YYYY-MM.csv       날짜별 가격 (date, seller, product_id, price, list_price, sold_out)
  catalog/aboutpet.json    상품 정보 (이름, 브랜드, 분류, 리뷰 수, 별점, 처음·마지막 확인일)
tests/                     파서 테스트
.github/workflows/         매일 03:17 KST 자동 수집 후 data/ 커밋
```

## 실행

```bash
python -m unittest discover -s tests -t .      # 테스트
python -m collector.collect --dry-run          # 저장 없이 수집 확인
python -m collector.collect                    # 수집 후 data/에 저장
python -m collector.collect --only cat-food    # 특정 분류만
```

분류: `dog-food`, `dog-supplement`, `cat-food`, `cat-supplement`

## 수집 방식

어바웃펫 카테고리 목록 요청(`/shop/getScateGoodsList`)으로 소분류마다 최대 300개씩 받는다.
`page` 파라미터는 페이지 번호가 아니라 시작 위치(오프셋)다.
2026-11-20 기준 요청 35회로 상품 2,606개(강아지 사료 1,085 / 강아지 영양제 57 / 고양이 사료 1,383 / 고양이 영양제 81).

같은 날 다시 실행하면 그날 가격 기록을 덮어쓴다.

## 판매처별 수집 가능 여부 (2026-11-20 확인)

| 판매처 | 상태 |
|---|---|
| 어바웃펫 | 수집 중. robots.txt 허용, 봇 차단 없음 |
| 펫프렌즈 | 제외. robots.txt는 허용하지만 상품 페이지에 AWS WAF 봇 챌린지 |
| 네이버 쇼핑 / 스마트스토어 | 제외. robots.txt가 일반 크롤러(`User-agent: *`) 전체 차단 |
| 쿠팡 | 제외. 봇 차단 |

## 수집 원칙

robots.txt 허용 페이지만, 요청 간 4초 이상 간격, 차단 신호(403/429/WAF) 시 즉시 중단하고 저장하지 않음,
User-Agent에 연락처(`BOT_CONTACT`, 저장소 Secret) 표시. 자세한 내용은 기획서 8장.
