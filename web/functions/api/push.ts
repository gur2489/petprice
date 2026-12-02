// 웹 푸시 구독 (이 브라우저로 가격 알림 받기)
// POST   { endpoint, keys: { p256dh, auth } }  → 로그인한 사람의 구독으로 저장 (알림 수신 동의 시각을 함께 기록)
// DELETE { endpoint }                          → 이 기기 알림 끄기. 로그인하지 않아도 된다:
//          광고성 알림의 수신거부에 로그인을 요구하면 안 되고(정보통신망법 제50조 제5항), 구독 주소 자체가 그 기기만 아는 값이다
import { fail, json, needUser, readBody, type Ctx } from "../../server/core";
import { alertsReady, SUBS_MAX } from "../../server/alerts";

type Body = { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
const B64 = /^[A-Za-z0-9_-]{8,200}={0,2}$/;
const okEndpoint = (e: string) => /^https:\/\/[^\s]{10,800}$/.test(e);

export async function onRequestPost(ctx: Ctx): Promise<Response> {
  const u = needUser(ctx);
  if (u instanceof Response) return u;
  const b = await readBody<Body>(ctx.request);
  const endpoint = String(b?.endpoint ?? "");
  const p256dh = String(b?.keys?.p256dh ?? "");
  const auth = String(b?.keys?.auth ?? "");
  if (!okEndpoint(endpoint) || !B64.test(p256dh) || !B64.test(auth)) return fail("알림 구독 정보를 읽지 못했어요");
  await alertsReady(ctx.env);
  const db = ctx.env.DB;
  const n = await db.prepare("SELECT COUNT(*) AS n FROM push_subs WHERE user_id = ? AND endpoint != ?").bind(u.id, endpoint).first<{ n: number }>();
  if ((n?.n ?? 0) >= SUBS_MAX) {
    // 오래된 기기 구독부터 정리한다
    await db.prepare("DELETE FROM push_subs WHERE id IN (SELECT id FROM push_subs WHERE user_id = ? ORDER BY COALESCE(last_ok_at, consent_at) LIMIT 1)").bind(u.id).run();
  }
  await db
    .prepare(
      `INSERT INTO push_subs (user_id, endpoint, p256dh, auth) VALUES (?, ?, ?, ?)
       ON CONFLICT (endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, fail_count = 0`,
    )
    .bind(u.id, endpoint, p256dh, auth)
    .run();
  return json({ ok: true });
}

export async function onRequestDelete(ctx: Ctx): Promise<Response> {
  const b = await readBody<Body>(ctx.request);
  const endpoint = String(b?.endpoint ?? "");
  if (!okEndpoint(endpoint)) return fail("알림 구독 정보를 읽지 못했어요");
  await alertsReady(ctx.env);
  await ctx.env.DB.prepare("DELETE FROM push_subs WHERE endpoint = ?").bind(endpoint).run();
  return json({ ok: true });
}
