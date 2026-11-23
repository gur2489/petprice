// 신고: 서로 다른 3명이 신고하면 자동으로 숨긴다
import { fail, json, needUser, overLimit, readBody, type Ctx } from "../../server/core";

const TABLE = { review: "reviews", post: "posts", comment: "comments" } as const;
const REASONS = ["욕설·비하", "광고·도배", "거짓 정보", "개인정보 노출", "기타"];
const AUTO_HIDE = 3;

export async function onRequestPost(ctx: Ctx): Promise<Response> {
  const u = needUser(ctx);
  if (u instanceof Response) return u;
  const b = await readBody<{ type?: keyof typeof TABLE; id?: number; reason?: string }>(ctx.request);
  if (!b?.type || !(b.type in TABLE) || !Number.isInteger(b.id)) return fail("신고할 글을 찾지 못했어요");
  if (!REASONS.includes(b.reason ?? "")) return fail("신고 이유를 골라 주세요");
  if (await overLimit(ctx.env, "reports", u.id, 30)) return fail("오늘은 신고를 더 할 수 없어요", 429);
  const db = ctx.env.DB;
  const table = TABLE[b.type];
  const target = await db.prepare(`SELECT user_id FROM ${table} WHERE id = ?`).bind(b.id).first<{ user_id: number }>();
  if (!target) return fail("이미 지워진 글이에요", 404);
  if (target.user_id === u.id) return fail("내 글은 신고할 수 없어요");
  await db
    .prepare("INSERT INTO reports (target_type, target_id, user_id, reason) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING")
    .bind(b.type, b.id, u.id, b.reason)
    .run();
  const n = await db.prepare("SELECT COUNT(*) AS n FROM reports WHERE target_type = ? AND target_id = ?").bind(b.type, b.id).first<{ n: number }>();
  if ((n?.n ?? 0) >= AUTO_HIDE) await db.prepare(`UPDATE ${table} SET hidden = 1 WHERE id = ?`).bind(b.id).run();
  return json({ ok: true });
}
