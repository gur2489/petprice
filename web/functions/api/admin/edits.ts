// 관리자 상품 수정 요청 (관리자 페이지에서 저장 → 다음 날 아침 가격 수집 작업이 상품 데이터에 반영)
//
// GET    /api/admin/edits        → 수정 요청 목록 (관리자 로그인 또는 관리자 키: 매일 작업이 MNBAP_ADMIN_TOKEN 으로 읽어 간다)
// POST   /api/admin/edits        → 요청 추가 (관리자 로그인 필요)  { productId, action, value? }
// DELETE /api/admin/edits?id=N   → 아직 반영 전인 요청 취소 (관리자)
//
// action: hide(숨김) show(되살림) block(사이트에서 빼고 다시 등록 안 함) rename(이름) grams(총 중량 g)
//         coupangUrl(쿠팡 상품 주소로 다시 연결) note(관리자 메모)
import { fail, isAdmin, json, readBody, type Ctx, type Env } from "../../../server/core";
import { tokenOk } from "../sizes";

const SQL = `
CREATE TABLE IF NOT EXISTS admin_edits (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id TEXT    NOT NULL,
  action     TEXT    NOT NULL,
  value      TEXT,
  user_id    INTEGER NOT NULL,
  created_at TEXT    NOT NULL DEFAULT (datetime('now'))
)`;
const ACTIONS = new Set(["hide", "show", "block", "rename", "grams", "coupangUrl", "note", "priceOk", "ingredientOk", "ingredientClear"]);
const ready = (env: Env) => env.DB.prepare(SQL).run();

export async function onRequestGet({ env, request, data }: Ctx): Promise<Response> {
  // 메모 등 관리자 내용이 들어 있어 관리자만 (예전에는 공개였다)
  if (!isAdmin(data.user) && !(await tokenOk(env, request))) return fail("관리자만 볼 수 있어요", 403);
  await ready(env);
  const { results } = await env.DB.prepare(
    "SELECT id, product_id AS productId, action, value, created_at AS createdAt FROM admin_edits ORDER BY id",
  ).all();
  return json({ items: results });
}

type Body = { productId?: string; action?: string; value?: string | number | null };

export async function onRequestPost({ env, request, data }: Ctx): Promise<Response> {
  if (!isAdmin(data.user)) return fail("관리자만 할 수 있어요", 403);
  const b = await readBody<Body>(request);
  const pid = String(b?.productId ?? "");
  const action = String(b?.action ?? "");
  let value = b?.value == null ? null : String(b.value).trim();
  if (!/^[A-Za-z0-9_-]{4,20}$/.test(pid)) return fail("상품 번호가 이상해요");
  if (!ACTIONS.has(action)) return fail("할 수 없는 작업이에요");
  if (action === "rename" && (!value || value.length > 120)) return fail("이름은 1~120자로 적어 주세요");
  if (action === "grams") {
    const g = Math.round(Number(value));
    if (!(g >= 10 && g <= 50_000)) return fail("총 중량은 10g~50kg 사이 숫자(g)로 적어 주세요");
    value = String(g);
  }
  if (action === "coupangUrl" && !/^https:\/\/(www\.)?coupang\.com\/vp\/products\/\d+(\?[^\s]*)?$/.test(value ?? ""))
    return fail("쿠팡 상품 주소(https://www.coupang.com/vp/products/…)를 넣어 주세요");
  if (action === "note") value = (value ?? "").slice(0, 300);
  if (action === "priceOk" && !/^\d{1,9}$/.test(value ?? "")) return fail("확인한 가격(원)이 없어요");
  await ready(env);
  await env.DB.prepare("INSERT INTO admin_edits (product_id, action, value, user_id) VALUES (?, ?, ?, ?)").bind(pid, action, value, data.user!.id).run();
  return json({ ok: true });
}

export async function onRequestDelete({ env, request, data }: Ctx): Promise<Response> {
  if (!isAdmin(data.user)) return fail("관리자만 할 수 있어요", 403);
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return fail("요청 번호가 이상해요");
  await ready(env);
  await env.DB.prepare("DELETE FROM admin_edits WHERE id = ?").bind(id).run();
  return json({ ok: true });
}
