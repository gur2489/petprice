// 글 하나: 보기(댓글 포함), 고치기, 지우기
import { checkText, fail, isAdmin, json, needUser, param, readBody, type Ctx } from "../../../../server/core";

type Post = {
  id: number;
  board: string;
  user_id: number;
  title: string;
  body: string;
  product_id: string | null;
  comment_count: number;
  hidden: number;
  created_at: string;
  updated_at: string;
  nickname: string;
};

function load(ctx: Ctx) {
  return ctx.env.DB.prepare("SELECT p.*, u.nickname FROM posts p JOIN users u ON u.id = p.user_id WHERE p.id = ?")
    .bind(Number(param(ctx, "id")))
    .first<Post>();
}

export async function onRequestGet(ctx: Ctx): Promise<Response> {
  const me = ctx.data.user;
  const p = await load(ctx);
  if (!p || (p.hidden && p.user_id !== me?.id && !isAdmin(me))) return fail("글을 찾을 수 없어요", 404);
  const { results } = await ctx.env.DB.prepare(
    `SELECT c.id, c.user_id, c.body, c.hidden, c.created_at, u.nickname FROM comments c JOIN users u ON u.id = c.user_id
     WHERE c.post_id = ? AND (c.hidden = 0 OR c.user_id = ? OR ?) ORDER BY c.id`,
  )
    .bind(p.id, me?.id ?? 0, isAdmin(me) ? 1 : 0)
    .all<{ id: number; user_id: number }>();
  const { user_id, ...post } = p;
  return json({
    post: { ...post, mine: user_id === me?.id },
    comments: results.map(({ user_id: cu, ...c }) => ({ ...c, mine: cu === me?.id })),
  });
}

export async function onRequestPut(ctx: Ctx): Promise<Response> {
  const u = needUser(ctx);
  if (u instanceof Response) return u;
  const p = await load(ctx);
  if (!p) return fail("글을 찾을 수 없어요", 404);
  if (p.user_id !== u.id) return fail("내가 쓴 글만 고칠 수 있어요", 403);
  const b = await readBody<{ title?: string; body?: string }>(ctx.request);
  const title = (b?.title ?? "").trim();
  const body = (b?.body ?? "").trim();
  const err = checkText(title, "제목", 2, 60) ?? checkText(body, "내용", 5, 3000);
  if (err) return fail(err);
  await ctx.env.DB.prepare("UPDATE posts SET title = ?, body = ?, updated_at = datetime('now') WHERE id = ?").bind(title, body, p.id).run();
  return json({ ok: true });
}

export async function onRequestDelete(ctx: Ctx): Promise<Response> {
  const u = needUser(ctx);
  if (u instanceof Response) return u;
  const p = await load(ctx);
  if (!p) return fail("이미 지워진 글이에요", 404);
  if (p.user_id !== u.id && !isAdmin(u)) return fail("내가 쓴 글만 지울 수 있어요", 403);
  const db = ctx.env.DB;
  await db.batch([db.prepare("DELETE FROM comments WHERE post_id = ?").bind(p.id), db.prepare("DELETE FROM posts WHERE id = ?").bind(p.id)]);
  return json({ ok: true });
}
