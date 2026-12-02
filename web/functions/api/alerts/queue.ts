// 알림 발송 작업(GitHub Actions, tools/send_alerts.py) 전용: 보낼 대상 목록
// GET (Authorization: Bearer <MNBAP_ADMIN_TOKEN>) → { users: [{ userId, subs: [...], alerts: [...] }] }
// 알림을 받을 기기(푸시 구독)가 있는 사람만 담는다.
import { fail, json, type Ctx } from "../../../server/core";
import { alertsReady } from "../../../server/alerts";
import { tokenOk } from "../sizes";

type Sub = { user_id: number; endpoint: string; p256dh: string; auth: string };
type Alert = { user_id: number; product_id: string; low: number; target_price: number | null; last_sent_at: string | null; last_sent_price: number | null };

export async function onRequestGet({ env, request }: Ctx): Promise<Response> {
  if (!(await tokenOk(env, request))) return fail("관리자 키가 맞지 않아요", 401);
  await alertsReady(env);
  const subs = (await env.DB.prepare("SELECT user_id, endpoint, p256dh, auth FROM push_subs").all<Sub>()).results;
  const alerts = (
    await env.DB.prepare("SELECT user_id, product_id, low, target_price, last_sent_at, last_sent_price FROM price_alerts WHERE user_id IN (SELECT user_id FROM push_subs)").all<Alert>()
  ).results;
  const users = new Map<number, { userId: number; subs: { endpoint: string; p256dh: string; auth: string }[]; alerts: unknown[] }>();
  for (const s of subs) {
    const u = users.get(s.user_id) ?? { userId: s.user_id, subs: [], alerts: [] };
    u.subs.push({ endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth });
    users.set(s.user_id, u);
  }
  for (const a of alerts) {
    users.get(a.user_id)?.alerts.push({ productId: a.product_id, low: !!a.low, target: a.target_price, lastSentAt: a.last_sent_at, lastSentPrice: a.last_sent_price });
  }
  return json({ users: [...users.values()].filter((u) => u.alerts.length) });
}
