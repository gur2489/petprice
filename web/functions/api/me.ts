// 내 정보: 확인, 닉네임 바꾸기, 탈퇴(내가 쓴 글과 함께 삭제)
import { checkNickname, clearSessionCookie, fail, json, needUser, readBody, type Ctx } from "../../server/core";
import { alertsReady } from "../../server/alerts";

export async function onRequestGet({ data }: Ctx): Promise<Response> {
  const u = data.user;
  return json({ user: u ? { id: u.id, nickname: u.nickname, role: u.role } : null });
}

export async function onRequestPatch(ctx: Ctx): Promise<Response> {
  const u = needUser(ctx);
  if (u instanceof Response) return u;
  const b = await readBody<{ nickname?: string }>(ctx.request);
  const nickname = (b?.nickname ?? "").trim();
  const err = checkNickname(nickname);
  if (err) return fail(err);
  const taken = await ctx.env.DB.prepare("SELECT id FROM users WHERE nickname = ? AND id != ?").bind(nickname, u.id).first();
  if (taken) return fail("이미 쓰고 있는 닉네임이에요");
  await ctx.env.DB.prepare("UPDATE users SET nickname = ? WHERE id = ?").bind(nickname, u.id).run();
  return json({ ok: true, nickname });
}

export async function onRequestDelete(ctx: Ctx): Promise<Response> {
  const u = needUser(ctx);
  if (u instanceof Response) return u;
  const db = ctx.env.DB;
  // 가격 알림·기기·찜 표가 아직 없으면 아래 DELETE 가 실패해 탈퇴가 막히므로 먼저 만든다
  await alertsReady(ctx.env);
  // 내 글에 달린 남의 댓글까지 함께 지운다 (글이 없어지므로)
  await db.batch([
    db.prepare("DELETE FROM comments WHERE post_id IN (SELECT id FROM posts WHERE user_id = ?)").bind(u.id),
    db.prepare("UPDATE posts SET comment_count = comment_count - (SELECT COUNT(*) FROM comments c WHERE c.post_id = posts.id AND c.user_id = ?) WHERE id IN (SELECT post_id FROM comments WHERE user_id = ?)").bind(u.id, u.id),
    db.prepare("DELETE FROM comments WHERE user_id = ?").bind(u.id),
    db.prepare("DELETE FROM posts WHERE user_id = ?").bind(u.id),
    db.prepare("DELETE FROM reviews WHERE user_id = ?").bind(u.id),
    db.prepare("DELETE FROM reports WHERE user_id = ?").bind(u.id),
    db.prepare("DELETE FROM price_alerts WHERE user_id = ?").bind(u.id),
    db.prepare("DELETE FROM push_subs WHERE user_id = ?").bind(u.id),
    db.prepare("DELETE FROM saved_items WHERE user_id = ?").bind(u.id),
    db.prepare("DELETE FROM users WHERE id = ?").bind(u.id),
  ]);
  return json({ ok: true }, 200, { "set-cookie": clearSessionCookie() });
}
