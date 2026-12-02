// 찜 목록을 로그인 계정에 저장 (브라우저 찜과 합쳐서 쓴다. components/SavedSync.tsx)
// GET → { ids }   PUT { ids } → 계정의 찜 목록을 이 목록으로 바꾼다
import { fail, ID_RE, json, needUser, readBody, type Ctx } from "../../server/core";
import { alertsReady, SAVED_MAX } from "../../server/alerts";

export async function onRequestGet(ctx: Ctx): Promise<Response> {
  const u = needUser(ctx);
  if (u instanceof Response) return u;
  await alertsReady(ctx.env);
  const { results } = await ctx.env.DB.prepare("SELECT product_id FROM saved_items WHERE user_id = ? ORDER BY rowid").bind(u.id).all();
  return json({ ids: (results as { product_id: string }[]).map((r) => r.product_id) });
}

export async function onRequestPut(ctx: Ctx): Promise<Response> {
  const u = needUser(ctx);
  if (u instanceof Response) return u;
  const b = await readBody<{ ids?: unknown }>(ctx.request);
  if (!b || !Array.isArray(b.ids)) return fail("목록을 읽지 못했어요");
  const ids = [...new Set(b.ids.filter((x): x is string => typeof x === "string" && ID_RE.test(x)))].slice(0, SAVED_MAX);
  await alertsReady(ctx.env);
  const db = ctx.env.DB;
  await db.batch([
    db.prepare("DELETE FROM saved_items WHERE user_id = ?").bind(u.id),
    ...ids.map((id) => db.prepare("INSERT OR IGNORE INTO saved_items (user_id, product_id) VALUES (?, ?)").bind(u.id, id)),
  ]);
  return json({ ok: true, count: ids.length });
}
