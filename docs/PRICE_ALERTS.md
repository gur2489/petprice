# 가격 알림 설계

찜하거나 알림을 신청한 사료가 싸지면 메일로 알려 준다. 쿠팡 API 승인과 자체 도메인 연결 후에 켠다.

## 언제 켤 수 있나

| 필요한 것 | 이유 |
|---|---|
| 쿠팡 API 가격 기록 | 알림 기준이 되는 매일 가격 (이미 수집기 준비됨) |
| 자체 도메인 | 메일 발송 서비스(Resend)는 보내는 주소의 도메인 인증(SPF·DKIM)이 필요하다. `pages.dev`로는 불가 |
| Cloudflare D1 데이터베이스 | 구독 정보 저장 (무료 범위: 저장 5GB, 하루 읽기 500만 건) |
| Resend 계정 | 메일 발송 (무료: 하루 100통, 한 달 3,000통) |
| Cloudflare Turnstile | 신청 폼 자동 입력 방지 (무료) |

## 구조

```
[사이트 상세·찜 화면] --신청--> [Pages Functions /api/alerts/*] --저장--> [D1: subscriptions]
                                       |
                                       +--확인 메일--> 사용자 (링크를 눌러야 활성화: 이중 확인)

[GitHub Actions collect-prices] --매일 가격 기록 후--> POST /api/alerts/check (비밀 헤더)
       Functions: 활성 구독마다 조건 확인 --> 조건 맞으면 Resend로 메일 --> last_notified 기록
```

- 사이트는 지금처럼 정적 파일로 두고, 알림만 Cloudflare Pages Functions(같은 프로젝트의 `functions/` 폴더)로 처리한다. 서버를 따로 운영하지 않는다.
- 가격 판단은 사이트가 빌드 때 만드는 `/price-index.json`(상품별 현재가·30일 최저가)을 Functions가 읽어서 한다. 가격 계산 로직을 두 군데 두지 않기 위해서다.

## 알림 조건

| 종류 | 조건 | 메일 문구 예 |
|---|---|---|
| 목표가 | 현재가 ≤ 사용자가 정한 가격 | "오리젠 오리지널 6kg이 84,000원이 됐어요 (목표 85,000원)" |
| 저점 | 현재가 ≤ 최근 30일 최저가이고 30일 평균보다 3% 이상 쌈 | "최근 30일 중 가장 싸요" |

- 같은 구독은 7일에 한 번까지만 보낸다. 단, 마지막 알림 가격보다 더 내려가면 다시 보낸다.
- 품절이거나 3일 넘게 가격이 확인되지 않은 상품은 보내지 않는다.

## 데이터 (web/server/schema.sql)

`subscriptions`: 이메일, 상품 id, 종류(target/low), 목표가, 확인 여부, 확인·해지 토큰, 마지막 알림 시각·가격, 만든 시각.

- 이메일은 알림 목적으로만 쓰고, 해지하면 즉시 삭제한다. 확인하지 않은 신청은 7일 뒤 삭제한다.
- 한 이메일당 구독 30개까지.

## API (alerts/functions/api/alerts/[[path]].ts)

| 경로 | 하는 일 |
|---|---|
| `POST /api/alerts/subscribe` | {email, productId, kind, target?, turnstileToken} → 저장 후 확인 메일 |
| `GET /api/alerts/verify?token=` | 확인 완료 → 안내 페이지로 이동 |
| `GET /api/alerts/unsubscribe?token=` | 해지(삭제) → 안내 페이지로 이동. 모든 메일 하단에 링크 |
| `POST /api/alerts/check` | 수집기 전용(헤더 `x-alerts-secret`). 조건 맞는 구독에 메일 발송 |

## 화면

- 상품 상세 하단 구매 바 옆에 🔔 "가격 알림" 버튼 → 아래에서 올라오는 창: 이메일, 종류(목표가/저점), 목표가 입력, 개인정보 수집 동의 체크.
- 찜 목록 상단에 "찜한 사료 모두 저점 알림 받기".
- `NEXT_PUBLIC_ALERTS_ENABLED=1` 일 때만 버튼이 보이게 한다.

## 켜는 순서

1. 도메인 연결 → Resend에 도메인 추가, DNS에 SPF·DKIM 레코드 등록
2. `wrangler d1 create petprice` → `wrangler d1 execute petprice --file web/server/schema.sql`
3. `alerts/functions` 를 `web/functions` 로 옮기고, Pages 프로젝트에 D1 바인딩(`DB`)과 비밀값(`RESEND_API_KEY`, `TURNSTILE_SECRET`, `ALERTS_SECRET`, `MAIL_FROM`) 등록
4. 사이트 빌드에 `/price-index.json` 추가, 배포 환경변수 `NEXT_PUBLIC_ALERTS_ENABLED=1`
5. `collect-prices.yml` 마지막 단계에 `curl -X POST https://도메인/api/alerts/check -H "x-alerts-secret: …"` 추가
6. 개인정보처리방침에 수집 항목(이메일)·목적(가격 알림)·보유 기간(해지 시 즉시 삭제) 추가

## 비용

모두 무료 범위. 구독자가 하루 100통을 넘기면 Resend 유료(월 20달러부터) 또는 웹 푸시 알림을 검토한다.
