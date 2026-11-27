// 관리자가 쿠팡 상품 페이지를 직접 열어 확인한 가격 (확장 프로그램이 저장, 매시간 작업이 가격 기록에 넣는다)
//
// GET  /api/manual-prices  → 최근 3일 동안 확인한 가격 (공개: 쿠팡 옵션 번호·가격뿐, 개인 정보 없음)
// POST /api/manual-prices  → 저장. 'Authorization: Bearer <키>' 필요 (확장 프로그램 키)
//
// 쿠팡 검색 API에는 시간당 한도가 있어서, 하루에 다 확인하지 못한 상품은 관리자가 직접 열어 확인할 수 있게 한다.
// 확장 프로그램은 관리자 목록에서 연 페이지(#mnbap-price=)에서만, 화면에 보이는 판매가를 읽는다.
import { fail, json, readBody, type Ctx, type Env } from "../../server/core";
import { tokenOk } from "./sizes";

const SQL = `
CREATE TABLE IF NOT EXISTS coupang_manual_prices (
  vendor_item_id TEXT    NOT NULL,
  read_date      TEXT    NOT NULL,
  product_id     TEXT,
  item_id        TEXT,
  price          INTEGER,
  sold_out       INTEGER NOT NULL DEFAULT 0,
  title          TEXT,
  read_at        TEXT    NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (vendor_item_id, read_date)
)`;
const ready = (env: Env) => env.DB.prepare(SQL).run();

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, content-type",
  "access-control-allow-methods": "GET, POST, OPTIONS",
};

export function onRequestOptions(): Response {
  return new Response(null, { status: 204, headers: CORS });
}

/** 한국 날짜 (YYYY-MM-DD) */
const kstDate = (d = new Date()) => new Date(d.getTime() + 9 * 3600_000).toISOString().slice(0, 10);

export async function onRequestGet({ env }: Ctx): Promise<Response> {
  await ready(env);
  const since = kstDate(new Date(Date.now() - 3 * 86400_000));
  const { results } = await env.DB.prepare(
    `SELECT vendor_item_id AS vendorItemId, product_id AS productId, read_date AS readDate, price, sold_out AS soldOut, title, read_at AS readAt
     FROM coupang_manual_prices WHERE read_date >= ? ORDER BY read_at`,
  )
    .bind(since)
    .all();
  return json({ items: results }, 200, CORS);
}

type Body = { vendorItemId?: string; productId?: string; itemId?: string; price?: number; soldOut?: boolean; title?: string };

export async function onRequestPost({ env, request }: Ctx): Promise<Response> {
  if (!(await tokenOk(env, request))) return fail("확장 프로그램 키가 맞지 않아요", 401);
  const b = await readBody<Body>(request);
  if (!b) return fail("내용을 읽지 못했어요");
  const vid = String(b.vendorItemId ?? "");
  const soldOut = !!b.soldOut;
  const price = Math.round(Number(b.price));
  if (!/^\d{5,20}$/.test(vid)) return fail("쿠팡 옵션 번호가 없어요");
  if (!soldOut && !(price >= 100 && price <= 5_000_000)) return fail("가격을 읽지 못했어요");
  await ready(env);
  await env.DB.prepare(
    `INSERT INTO coupang_manual_prices (vendor_item_id, read_date, product_id, item_id, price, sold_out, title, read_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(vendor_item_id, read_date) DO UPDATE SET price = excluded.price, sold_out = excluded.sold_out,
       title = excluded.title, read_at = excluded.read_at`,
  )
    .bind(
      vid,
      kstDate(),
      String(b.productId ?? "").slice(0, 20),
      String(b.itemId ?? "").slice(0, 20),
      soldOut ? null : price,
      soldOut ? 1 : 0,
      String(b.title ?? "").replace(/\s+/g, " ").trim().slice(0, 200) || null,
    )
    .run();
  return json({ ok: true }, 200, CORS);
}
