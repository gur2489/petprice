// 댓글 쓰기
import { checkText, fail, json, needUser, overLimit, param, readBody, type Ctx } from "../../../../server/core";

export async function onRequestPost(ctx: Ctx): Promise<Response> {
  const u = needUser(ctx);
  if (u instanceof Response) return u;
  const postId = Number(param(ctx, "id"));
  const post = await ctx.env.DB.prepare("SELECT id, hidden FROM posts WHERE id = ?").bind(postId).first<{ id: number; hidden: number }>();
  if (!post || post.hidden) return fail("글을 찾을 수 없어요", 404);
  const b = await readBody<{ body?: string }>(ctx.request);
  const body = (b?.body ?? "").trim();
  const err = checkText(body, "댓글", 1, 500);
  if (err) return fail(err);
  if (await overLimit(ctx.env, "comments", u.id, 60)) return fail("오늘은 댓글을 더 쓸 수 없어요", 429);
  const db = ctx.env.DB;
  await db.batch([
    db.prepare("INSERT INTO comments (post_id, user_id, body) VALUES (?, ?, ?)").bind(postId, u.id, body),
    db.prepare("UPDATE posts SET comment_count = comment_count + 1 WHERE id = ?").bind(postId),
  ]);
  return json({ ok: true });
}
