// 관리자가 쿠팡 상품 페이지에서 확장 프로그램으로 '멍냥밥에 추가'를 누른 상품 (매시간 작업이 상품 데이터에 등록한다)
//
// GET  /api/adds   → 추가 요청 목록 (관리자 로그인 또는 관리자 키)
// POST /api/adds   → 추가 요청. 'Authorization: Bearer <키>' 필요 (확장 프로그램 키)
//
// 쿠팡 검색 API 한도 때문에 자동 등록을 멈춘 동안, 관리자가 직접 고른 상품을 넣는 길이다.
// 파트너스 링크는 등록할 때 딥링크 API로 만든다 (검색 API를 쓰지 않는다).
import { fail, isAdmin, json, readBody, type Ctx, type Env } from "../../server/core";
import { tokenOk } from "./sizes";

const SQL = `
CREATE TABLE IF NOT EXISTS coupang_adds (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  vendor_item_id TEXT    NOT NULL UNIQUE,
  product_id     TEXT    NOT NULL,
  item_id        TEXT,
  title          TEXT    NOT NULL,
  price          INTEGER NOT NULL,
  image          TEXT,
  category       TEXT    NOT NULL,
  brand          TEXT,
  aboutpet_id    TEXT,
  created_at     TEXT    NOT NULL DEFAULT (datetime('now'))
)`;
const ready = (env: Env) => env.DB.prepare(SQL).run();
const CATEGORIES = new Set(["dog-food", "cat-food", "dog-supplement", "cat-supplement", "dog-treat", "cat-treat", "dog-goods", "cat-goods"]);

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, content-type",
  "access-control-allow-methods": "GET, POST, OPTIONS",
};

export function onRequestOptions(): Response {
  return new Response(null, { status: 204, headers: CORS });
}

export async function onRequestGet({ env, request, data }: Ctx): Promise<Response> {
  if (!isAdmin(data.user) && !(await tokenOk(env, request))) return fail("관리자만 볼 수 있어요", 403);
  await ready(env);
  const { results } = await env.DB.prepare(
    `SELECT id, vendor_item_id AS vendorItemId, product_id AS productId, item_id AS itemId, title, price, image, category, brand,
            aboutpet_id AS aboutpetId, created_at AS createdAt FROM coupang_adds ORDER BY id`,
  ).all();
  return json({ items: results }, 200, CORS);
}

type Body = {
  vendorItemId?: string;
  productId?: string;
  itemId?: string;
  title?: string;
  price?: number;
  image?: string;
  category?: string;
  brand?: string;
  aboutpetId?: string;
};

export async function onRequestPost({ env, request }: Ctx): Promise<Response> {
  if (!(await tokenOk(env, request))) return fail("확장 프로그램 키가 맞지 않아요", 401);
  const b = await readBody<Body>(request);
  if (!b) return fail("내용을 읽지 못했어요");
  const vid = String(b.vendorItemId ?? "");
  const pid = String(b.productId ?? "");
  const title = String(b.title ?? "").replace(/\s+/g, " ").trim().slice(0, 200);
  const price = Math.round(Number(b.price));
  const category = String(b.category ?? "");
  if (!/^\d{5,20}$/.test(vid) || !/^\d{3,20}$/.test(pid)) return fail("쿠팡 상품·옵션 번호를 읽지 못했어요. 상품 옵션을 고른 뒤 다시 눌러 주세요");
  if (!title) return fail("상품명을 읽지 못했어요");
  if (!(price >= 100 && price <= 5_000_000)) return fail("가격을 읽지 못했어요");
  if (!CATEGORIES.has(category)) return fail("분류(강아지/고양이, 사료/영양제/간식/용품)를 골라 주세요");
  const image = String(b.image ?? "");
  await ready(env);
  try {
    await env.DB.prepare(
      `INSERT INTO coupang_adds (vendor_item_id, product_id, item_id, title, price, image, category, brand, aboutpet_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        vid,
        pid,
        String(b.itemId ?? "").slice(0, 20) || null,
        title,
        price,
        /^https:\/\/[\w.-]*coupangcdn\.com\//.test(image) ? image.slice(0, 500) : null,
        category,
        String(b.brand ?? "").trim().slice(0, 40) || null,
        /^[A-Z]{2}\d{6,12}$/.test(String(b.aboutpetId ?? "")) ? String(b.aboutpetId) : null,
      )
      .run();
  } catch {
    return fail("이미 추가를 요청한 상품이에요", 409);
  }
  return json({ ok: true }, 200, CORS);
}
