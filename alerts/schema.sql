-- 가격 알림 구독 (Cloudflare D1). 설계: docs/PRICE_ALERTS.md
CREATE TABLE IF NOT EXISTS subscriptions (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  email         TEXT    NOT NULL,
  product_id    TEXT    NOT NULL,
  kind          TEXT    NOT NULL CHECK (kind IN ('target', 'low')),
  target_price  INTEGER,                     -- kind = 'target' 일 때만
  verified      INTEGER NOT NULL DEFAULT 0,  -- 확인 메일의 링크를 눌러야 1
  token         TEXT    NOT NULL UNIQUE,     -- 확인·해지 링크용 (추측 불가한 임의 값)
  last_notified_at TEXT,
  last_notified_price INTEGER,
  created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (email, product_id, kind)
);

CREATE INDEX IF NOT EXISTS idx_sub_product ON subscriptions (product_id, verified);
CREATE INDEX IF NOT EXISTS idx_sub_email ON subscriptions (email);

-- 확인하지 않은 신청 정리 (check 실행 때 함께 돌린다)
-- DELETE FROM subscriptions WHERE verified = 0 AND created_at < datetime('now', '-7 days');
