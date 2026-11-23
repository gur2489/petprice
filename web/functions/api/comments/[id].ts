// 댓글 지우기 (쓴 사람 또는 관리자)
import { fail, isAdmin, json, needUser, param, type Ctx } from "../../../server/core";

export async function onRequestDelete(ctx: Ctx): Promise<Response> {
  const u = needUser(ctx);
  if (u instanceof Response) return u;
  const id = Number(param(ctx, "id"));
  const c = await ctx.env.DB.prepare("SELECT user_id, post_id, hidden FROM comments WHERE id = ?")
    .bind(id)
    .first<{ user_id: number; post_id: number; hidden: number }>();
  if (!c) return fail("이미 지워진 댓글이에요", 404);
  if (c.user_id !== u.id && !isAdmin(u)) return fail("내가 쓴 댓글만 지울 수 있어요", 403);
  const db = ctx.env.DB;
  await db.batch([
    db.prepare("DELETE FROM comments WHERE id = ?").bind(id),
    db.prepare("UPDATE posts SET comment_count = MAX(comment_count - 1, 0) WHERE id = ?").bind(c.post_id),
  ]);
  return json({ ok: true });
}
