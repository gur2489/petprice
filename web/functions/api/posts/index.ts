// 게시판: 목록(GET ?board=&before=&productId=), 글쓰기(POST)
import { ID_RE, checkText, fail, json, needUser, overLimit, readBody, type Ctx } from "../../../server/core";

const BOARDS = ["talk", "qna", "show"];
const PAGE = 20;

export async function onRequestGet({ request, env }: Ctx): Promise<Response> {
  const q = new URL(request.url).searchParams;
  const board = q.get("board");
  const before = Number(q.get("before")) || 2 ** 31;
  const productId = q.get("productId");
  const where = ["p.hidden = 0", "p.id < ?"];
  const args: unknown[] = [before];
  if (board && BOARDS.includes(board)) {
    where.push("p.board = ?");
    args.push(board);
  }
  if (productId && ID_RE.test(productId)) {
    where.push("p.product_id = ?");
    args.push(productId);
  }
  const { results } = await env.DB.prepare(
    `SELECT p.id, p.board, p.title, substr(p.body, 1, 90) AS excerpt, p.product_id, p.comment_count, p.created_at, u.nickname
     FROM posts p JOIN users u ON u.id = p.user_id
     WHERE ${where.join(" AND ")} ORDER BY p.id DESC LIMIT ${PAGE + 1}`,
  )
    .bind(...args)
    .all<{ id: number }>();
  return json({ posts: results.slice(0, PAGE), more: results.length > PAGE });
}

export async function onRequestPost(ctx: Ctx): Promise<Response> {
  const u = needUser(ctx);
  if (u instanceof Response) return u;
  const b = await readBody<{ board?: string; title?: string; body?: string; productId?: string }>(ctx.request);
  if (!b || !BOARDS.includes(b.board ?? "")) return fail("게시판을 골라 주세요");
  const title = (b.title ?? "").trim();
  const body = (b.body ?? "").trim();
  const err = checkText(title, "제목", 2, 60) ?? checkText(body, "내용", 5, 3000);
  if (err) return fail(err);
  if (await overLimit(ctx.env, "posts", u.id, 10)) return fail("오늘은 글을 더 쓸 수 없어요. 내일 다시 써 주세요", 429);
  const productId = b.productId && ID_RE.test(b.productId) ? b.productId : null;
  const r = await ctx.env.DB.prepare("INSERT INTO posts (board, user_id, title, body, product_id) VALUES (?, ?, ?, ?, ?)")
    .bind(b.board, u.id, title, body, productId)
    .run();
  return json({ ok: true, id: r.meta.last_row_id });
}
