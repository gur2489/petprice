// 후기 지우기 (쓴 사람 또는 관리자)
import { fail, isAdmin, json, needUser, param, type Ctx } from "../../../server/core";

export async function onRequestDelete(ctx: Ctx): Promise<Response> {
  const u = needUser(ctx);
  if (u instanceof Response) return u;
  const id = Number(param(ctx, "id"));
  const r = await ctx.env.DB.prepare("SELECT user_id FROM reviews WHERE id = ?").bind(id).first<{ user_id: number }>();
  if (!r) return fail("이미 지워진 후기예요", 404);
  if (r.user_id !== u.id && !isAdmin(u)) return fail("내가 쓴 후기만 지울 수 있어요", 403);
  await ctx.env.DB.prepare("DELETE FROM reviews WHERE id = ?").bind(id).run();
  return json({ ok: true });
}
