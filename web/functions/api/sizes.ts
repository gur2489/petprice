// 쿠팡 상품 옵션 용량 (관리자 확장 프로그램이 저장, 매일 가격 수집 작업이 읽어 간다)
//
// GET  /api/sizes  → 저장된 용량 목록 (공개: 쿠팡 옵션 번호와 용량뿐, 개인 정보 없음)
// POST /api/sizes  → 용량 저장. 'Authorization: Bearer <키>' 필요 (관리자가 /admin/sizes/ 에서 만든 키)
//
// 확장 프로그램은 관리자가 직접 연 쿠팡 상품 페이지에 보이는 '총 중량'과 '100g당 가격'만 읽어 보낸다.
// 저장 전에 판매가 ÷ 총 중량 × 100 이 쿠팡이 보여 준 100g당 가격과 맞는지 확인해, 어긋나면 저장하지 않는다.
import { fail, json, readBody, type Ctx, type Env } from "../../server/core";

export const SIZE_SQL = `
CREATE TABLE IF NOT EXISTS coupang_sizes (
  vendor_item_id TEXT PRIMARY KEY,
  product_id     TEXT,
  item_id        TEXT,
  grams          INTEGER NOT NULL,
  unit_price     INTEGER NOT NULL,
  price          INTEGER NOT NULL,
  option_text    TEXT,
  read_at        TEXT NOT NULL DEFAULT (datetime('now'))
)`;
export const TOKEN_SQL = `
CREATE TABLE IF NOT EXISTS admin_tokens (
  hash       TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
)`;

/** 표를 만들고, 나중에 더한 칸(title)이 없으면 더한다 */
async function ensureSizes(env: Env) {
  await env.DB.prepare(SIZE_SQL).run();
  try {
    await env.DB.prepare("ALTER TABLE coupang_sizes ADD COLUMN title TEXT").run();
  } catch {
    // 이미 있음
  }
}

export async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function tokenOk(env: Env, req: Request): Promise<boolean> {
  const m = (req.headers.get("authorization") ?? "").match(/^Bearer\s+([A-Za-z0-9_-]{20,})$/);
  if (!m) return false;
  await env.DB.prepare(TOKEN_SQL).run();
  const row = await env.DB.prepare("SELECT hash FROM admin_tokens WHERE hash = ?").bind(await sha256(m[1])).first();
  return !!row;
}

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, content-type",
  "access-control-allow-methods": "GET, POST, OPTIONS",
};

export function onRequestOptions(): Response {
  return new Response(null, { status: 204, headers: CORS });
}

export async function onRequestGet({ env }: Ctx): Promise<Response> {
  await ensureSizes(env);
  const { results } = await env.DB.prepare(
    "SELECT vendor_item_id AS vendorItemId, product_id AS productId, grams, unit_price AS unitPrice, price, title, read_at AS readAt FROM coupang_sizes",
  ).all();
  return json({ items: results }, 200, CORS);
}

type Body = { vendorItemId?: string; productId?: string; itemId?: string; grams?: number; unitPrice?: number; price?: number; optionText?: string; title?: string };

export async function onRequestPost({ env, request }: Ctx): Promise<Response> {
  if (!(await tokenOk(env, request))) return fail("확장 프로그램 키가 맞지 않아요", 401);
  const b = await readBody<Body>(request);
  if (!b) return fail("내용을 읽지 못했어요");
  const vid = String(b.vendorItemId ?? "");
  const grams = Math.round(Number(b.grams));
  const unit = Math.round(Number(b.unitPrice));
  const price = Math.round(Number(b.price));
  if (!/^\d{5,20}$/.test(vid)) return fail("쿠팡 옵션 번호가 없어요");
  if (!(grams >= 100 && grams <= 50_000)) return fail("총 중량이 범위를 벗어나요");
  if (!(price > 0 && unit > 0)) return fail("가격을 읽지 못했어요");
  // 쿠팡이 보여 준 100g당 가격과 우리가 계산한 값이 맞아야 저장한다 (반올림 차이만 허용)
  const calc = (price / grams) * 100;
  if (Math.abs(calc - unit) > Math.max(2, unit * 0.02)) return fail(`값이 서로 맞지 않아요 (계산 ${Math.round(calc)}원, 쿠팡 ${unit}원)`);
  await ensureSizes(env);
  await env.DB.prepare(
    `INSERT INTO coupang_sizes (vendor_item_id, product_id, item_id, grams, unit_price, price, option_text, title, read_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(vendor_item_id) DO UPDATE SET grams = excluded.grams, unit_price = excluded.unit_price, price = excluded.price,
       option_text = excluded.option_text, title = excluded.title, read_at = excluded.read_at`,
  )
    .bind(
      vid,
      String(b.productId ?? "").slice(0, 20),
      String(b.itemId ?? "").slice(0, 20),
      grams,
      unit,
      price,
      String(b.optionText ?? "").slice(0, 200),
      String(b.title ?? "").replace(/\s+/g, " ").trim().slice(0, 200) || null,
    )
    .run();
  return json({ ok: true, grams }, 200, CORS);
}
