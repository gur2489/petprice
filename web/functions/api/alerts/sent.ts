// 알림 발송 작업(GitHub Actions, tools/send_alerts.py) 전용: 보낸 결과 기록
// POST (Authorization: Bearer <MNBAP_ADMIN_TOKEN>)
//   { sent: [{ userId, productId, price }], ok: [endpoint], failed: [endpoint], dead: [endpoint] }
//   sent   → 마지막 알림 시각·가격 기록 (같은 상품은 7일에 한 번, 더 내려가면 다시)
//   ok     → 정상 기기, failed → 실패 횟수 +1 (5번 넘게 실패하면 지움), dead → 푸시 서비스가 없다고 답한 기기(404·410) 바로 지움
import { fail, ID_RE, json, readBody, type Ctx } from "../../../server/core";
import { alertsReady } from "../../../server/alerts";
import { tokenOk } from "../sizes";

type Body = { sent?: { userId?: number; productId?: string; price?: number }[]; ok?: string[]; failed?: string[]; dead?: string[] };
const strs = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.startsWith("https://")).slice(0, 5000) : []);

export async function onRequestPost({ env, request }: Ctx): Promise<Response> {
  if (!(await tokenOk(env, request))) return fail("관리자 키가 맞지 않아요", 401);
  const b = await readBody<Body>(request);
  if (!b) return fail("내용을 읽지 못했어요");
  await alertsReady(env);
  const db = env.DB;
  const sent = (Array.isArray(b.sent) ? b.sent : []).filter((s) => Number.isInteger(s.userId) && ID_RE.test(String(s.productId)) && Number(s.price) > 0).slice(0, 5000);
  const stmts = [
    ...sent.map((s) =>
      db.prepare("UPDATE price_alerts SET last_sent_at = datetime('now'), last_sent_price = ? WHERE user_id = ? AND product_id = ?").bind(Math.round(Number(s.price)), s.userId, s.productId),
    ),
    ...strs(b.ok).map((e) => db.prepare("UPDATE push_subs SET last_ok_at = datetime('now'), fail_count = 0 WHERE endpoint = ?").bind(e)),
    ...strs(b.failed).map((e) => db.prepare("UPDATE push_subs SET fail_count = fail_count + 1 WHERE endpoint = ?").bind(e)),
    ...strs(b.dead).map((e) => db.prepare("DELETE FROM push_subs WHERE endpoint = ?").bind(e)),
    db.prepare("DELETE FROM push_subs WHERE fail_count >= 5"),
  ];
  // D1 한 번에 보내는 문장 수를 나눈다
  for (let i = 0; i < stmts.length; i += 100) await db.batch(stmts.slice(i, i + 100));
  return json({ ok: true, sent: sent.length });
}
