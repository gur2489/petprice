// 성분 이미지 읽기(OCR) 후보 (확장 프로그램이 올리고, 관리자가 이미지를 보고 확인한 뒤에만 상품에 반영된다)
//
// POST   /api/ocr          → 후보 저장. 'Authorization: Bearer <확장 프로그램 키>'
// GET    /api/ocr          → 후보 목록 (관리자 로그인)
// DELETE /api/ocr?id=N     → 후보 지우기 (관리자: 확인해서 저장했거나 틀린 후보)
import { fail, isAdmin, json, readBody, type Ctx, type Env } from "../../server/core";
import { sha256, TOKEN_SQL } from "./sizes";

const SQL = `
CREATE TABLE IF NOT EXISTS ocr_candidates (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id     TEXT NOT NULL,
  vendor_item_id TEXT,
  image_url      TEXT NOT NULL,
  crop           TEXT,
  value_json     TEXT NOT NULL,
  ingredients    TEXT,
  ocr_text       TEXT,
  created_at     TEXT NOT NULL DEFAULT (datetime('now'))
)`;
const ready = (env: Env) => env.DB.prepare(SQL).run();

async function tokenOk(env: Env, req: Request): Promise<boolean> {
  const m = (req.headers.get("authorization") ?? "").match(/^Bearer\s+([A-Za-z0-9_-]{20,})$/);
  if (!m) return false;
  await env.DB.prepare(TOKEN_SQL).run();
  return !!(await env.DB.prepare("SELECT hash FROM admin_tokens WHERE hash = ?").bind(await sha256(m[1])).first());
}

const NUTRIENTS = ["protein", "fat", "fiber", "ash", "moisture", "calcium", "phosphorus"];

type Body = {
  productId?: string;
  vendorItemId?: string;
  imageUrl?: string;
  crop?: { y: number; h: number; width: number; height: number };
  values?: Record<string, number>;
  ingredients?: string | null;
  text?: string;
};

const DEBUG_SQL = `
CREATE TABLE IF NOT EXISTS ocr_debug (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id TEXT,
  body       TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
)`;

export async function onRequestPost({ env, request }: Ctx): Promise<Response> {
  if (!(await tokenOk(env, request))) return fail("확장 프로그램 키가 맞지 않아요", 401);
  const b = await readBody<Body & { debug?: boolean }>(request);
  if (!b) return fail("내용을 읽지 못했어요");
  // 실패한 읽기의 원인 분석 기록 (모은 이미지 주소·읽은 글자 앞부분). 최근 30건만 둔다
  if (b.debug) {
    await env.DB.prepare(DEBUG_SQL).run();
    await env.DB.prepare("INSERT INTO ocr_debug (product_id, body) VALUES (?, ?)").bind(String(b.productId ?? "").slice(0, 20), JSON.stringify(b).slice(0, 60_000)).run();
    await env.DB.prepare("DELETE FROM ocr_debug WHERE id NOT IN (SELECT id FROM ocr_debug ORDER BY id DESC LIMIT 30)").run();
    return json({ ok: true });
  }
  const pid = String(b.productId ?? "");
  const url = String(b.imageUrl ?? "");
  if (!/^[A-Za-z0-9_-]{4,20}$/.test(pid)) return fail("상품 번호가 이상해요");
  if (!/^https:\/\/[^/]*coupangcdn\.com\//.test(url) || url.length > 1000) return fail("쿠팡 이미지 주소가 아니에요");
  const values: Record<string, number> = {};
  for (const k of NUTRIENTS) {
    const v = Number(b.values?.[k]);
    if (v > 0 && v < 100) values[k] = v;
  }
  if (Object.keys(values).length < 2) return fail("성분 수치가 너무 적어요");
  const c = b.crop;
  const crop = c && [c.y, c.h, c.width, c.height].every((n) => Number.isFinite(n)) ? JSON.stringify(c) : null;
  await ready(env);
  // 같은 상품·같은 이미지 후보는 하나만 둔다
  await env.DB.prepare("DELETE FROM ocr_candidates WHERE product_id = ? AND image_url = ?").bind(pid, url).run();
  await env.DB.prepare(
    "INSERT INTO ocr_candidates (product_id, vendor_item_id, image_url, crop, value_json, ingredients, ocr_text) VALUES (?, ?, ?, ?, ?, ?, ?)",
  )
    .bind(pid, String(b.vendorItemId ?? "").slice(0, 20), url, crop, JSON.stringify(values), (b.ingredients ?? "").slice(0, 1500) || null, (b.text ?? "").slice(0, 3000))
    .run();
  return json({ ok: true });
}

export async function onRequestGet({ env, data }: Ctx): Promise<Response> {
  if (!isAdmin(data.user)) return fail("관리자만 볼 수 있어요", 403);
  await ready(env);
  const { results } = await env.DB.prepare(
    "SELECT id, product_id AS productId, vendor_item_id AS vendorItemId, image_url AS imageUrl, crop, value_json AS valueJson, ingredients, ocr_text AS text, created_at AS createdAt FROM ocr_candidates ORDER BY id",
  ).all();
  return json({ items: results });
}

export async function onRequestDelete({ env, request, data }: Ctx): Promise<Response> {
  if (!isAdmin(data.user)) return fail("관리자만 할 수 있어요", 403);
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return fail("후보 번호가 이상해요");
  await ready(env);
  await env.DB.prepare("DELETE FROM ocr_candidates WHERE id = ?").bind(id).run();
  return json({ ok: true });
}
