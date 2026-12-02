-- 멍냥밥 서버 데이터 (Cloudflare D1)
-- 적용: npx wrangler d1 execute petprice --remote --file server/schema.sql
-- 표를 바꿀 때는 이 파일에 추가만 하고(IF NOT EXISTS), 기존 열은 지우지 않는다.

-- 회원: 카카오 회원번호로만 식별한다. 카카오 닉네임·이메일은 받지 않는다 (공개 닉네임은 사이트에서 정함).
CREATE TABLE IF NOT EXISTS users (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  kakao_id    TEXT    NOT NULL UNIQUE,
  nickname    TEXT    NOT NULL,
  role        TEXT    NOT NULL DEFAULT 'user',   -- user | admin
  banned      INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- 상품 후기: 한 사람이 상품마다 하나 (다시 쓰면 고친다)
CREATE TABLE IF NOT EXISTS reviews (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id  TEXT    NOT NULL,
  user_id     INTEGER NOT NULL,
  liking      TEXT    NOT NULL CHECK (liking IN ('good', 'ok', 'bad')),   -- 잘 먹어요 / 보통 / 안 먹어요
  stool       TEXT    NOT NULL CHECK (stool IN ('good', 'soft', 'bad')),  -- 좋아요 / 조금 물러요 / 설사
  allergy     INTEGER NOT NULL DEFAULT 0,                                   -- 가려움 등 반응이 있었는지
  body        TEXT    NOT NULL DEFAULT '',
  pet_species TEXT,
  pet_months  INTEGER,
  pet_size    TEXT,
  hidden      INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (product_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_reviews_product ON reviews (product_id, hidden, updated_at);

-- 게시판
CREATE TABLE IF NOT EXISTS posts (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  board         TEXT    NOT NULL CHECK (board IN ('talk', 'qna', 'show')),  -- 사료 고민 / 질문 / 자랑
  user_id       INTEGER NOT NULL,
  title         TEXT    NOT NULL,
  body          TEXT    NOT NULL,
  product_id    TEXT,                                                      -- 상품 이야기면 연결
  comment_count INTEGER NOT NULL DEFAULT 0,
  hidden        INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_posts_board ON posts (board, hidden, id);
CREATE INDEX IF NOT EXISTS idx_posts_list ON posts (hidden, id);

CREATE TABLE IF NOT EXISTS comments (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id     INTEGER NOT NULL,
  user_id     INTEGER NOT NULL,
  body        TEXT    NOT NULL,
  hidden      INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_comments_post ON comments (post_id, id);

-- 신고: 같은 글을 여러 사람이 3번 신고하면 자동으로 숨긴다
CREATE TABLE IF NOT EXISTS reports (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  target_type TEXT    NOT NULL CHECK (target_type IN ('review', 'post', 'comment')),
  target_id   INTEGER NOT NULL,
  user_id     INTEGER NOT NULL,
  reason      TEXT    NOT NULL,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (target_type, target_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_reports_target ON reports (target_type, target_id);

-- 가격 알림 (docs/PRICE_ALERTS.md, 도메인 연결 후 사용)
CREATE TABLE IF NOT EXISTS subscriptions (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  email         TEXT    NOT NULL,
  product_id    TEXT    NOT NULL,
  kind          TEXT    NOT NULL CHECK (kind IN ('target', 'low')),
  target_price  INTEGER,
  verified      INTEGER NOT NULL DEFAULT 0,
  token         TEXT    NOT NULL UNIQUE,
  last_notified_at TEXT,
  last_notified_price INTEGER,
  created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (email, product_id, kind)
);
CREATE INDEX IF NOT EXISTS idx_sub_product ON subscriptions (product_id, verified);

-- 찜·가격 알림(웹 푸시) — 2026-12-01. 실제로는 처음 쓸 때 server/alerts.ts 가 만든다 (같은 정의)
CREATE TABLE IF NOT EXISTS saved_items (
  user_id    INTEGER NOT NULL,
  product_id TEXT    NOT NULL,
  created_at TEXT    NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, product_id)
);
CREATE TABLE IF NOT EXISTS push_subs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL,
  endpoint    TEXT    NOT NULL UNIQUE,
  p256dh      TEXT    NOT NULL,
  auth        TEXT    NOT NULL,
  consent_at  TEXT    NOT NULL DEFAULT (datetime('now')),   -- 광고성 정보 수신 동의 시각 (2년마다 다시 확인)
  last_ok_at  TEXT,
  fail_count  INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_push_subs_user ON push_subs (user_id);
CREATE TABLE IF NOT EXISTS price_alerts (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id         INTEGER NOT NULL,
  product_id      TEXT    NOT NULL,
  product_name    TEXT,
  low             INTEGER NOT NULL DEFAULT 1,
  target_price    INTEGER,
  created_at      TEXT    NOT NULL DEFAULT (datetime('now')),
  last_sent_at    TEXT,
  last_sent_price INTEGER,
  UNIQUE (user_id, product_id)
);
CREATE INDEX IF NOT EXISTS idx_price_alerts_user ON price_alerts (user_id);
