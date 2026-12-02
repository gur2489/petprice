// 가격 알림(웹 푸시)·찜 동기화 공통: 표 만들기, 한도
// 표는 처음 쓸 때 만든다(CREATE IF NOT EXISTS). 정의는 server/schema.sql 에도 같이 적어 둔다.
import type { Env } from "./core";

const SQL = [
  // 찜: 로그인하면 브라우저 찜 목록을 계정에도 저장한다 (기기를 바꿔도 남게, 알림의 바탕)
  `CREATE TABLE IF NOT EXISTS saved_items (
    user_id    INTEGER NOT NULL,
    product_id TEXT    NOT NULL,
    created_at TEXT    NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, product_id)
  )`,
  // 웹 푸시 구독: 브라우저(기기)마다 하나. 푸시 서비스가 없다고 답하면(404·410) 지운다
  `CREATE TABLE IF NOT EXISTS push_subs (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER NOT NULL,
    endpoint    TEXT    NOT NULL UNIQUE,
    p256dh      TEXT    NOT NULL,
    auth        TEXT    NOT NULL,
    consent_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    last_ok_at  TEXT,
    fail_count  INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE INDEX IF NOT EXISTS idx_push_subs_user ON push_subs (user_id)`,
  // 가격 알림: 사람·상품마다 하나. low=평소보다 싸지면, target_price=이 가격 이하가 되면 (둘 다 켤 수 있다)
  `CREATE TABLE IF NOT EXISTS price_alerts (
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
  )`,
  `CREATE INDEX IF NOT EXISTS idx_price_alerts_user ON price_alerts (user_id)`,
];

let done = false;
export async function alertsReady(env: Env) {
  if (done) return;
  await env.DB.batch(SQL.map((s) => env.DB.prepare(s)));
  done = true;
}

export const SAVED_MAX = 200;
export const ALERTS_MAX = 100;
export const SUBS_MAX = 10;
