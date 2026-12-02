// 가격 알림 신청·확인·해지 (로그인 필요)
// GET                       → { alerts: [{ productId, low, target, createdAt, lastSentAt, lastSentPrice }], devices }
// POST { productId, low, target }        → 한 상품 알림 저장 (low: 평소보다 싸지면, target: 이 가격 이하가 되면)
// POST { productIds: [...], low: true }  → 여러 상품 한꺼번에 저점 알림 (찜 목록 "모두 알림 받기")
// DELETE ?productId=…       → 그 상품 알림 해지,  DELETE ?all=1 → 모든 알림 해지
// 실제 발송은 GitHub Actions(tools/send_alerts.py)가 하루 두 번 /api/alerts/queue 로 읽어 가서 한다.
import { fail, ID_RE, json, needUser, readBody, type Ctx } from "../../server/core";
import { ALERTS_MAX, alertsReady } from "../../server/alerts";

export async function onRequestGet(ctx: Ctx): Promise<Response> {
  const u = needUser(ctx);
  if (u instanceof Response) return u;
  await alertsReady(ctx.env);
  const db = ctx.env.DB;
  const { results } = await db
    .prepare(
      "SELECT product_id AS productId, product_name AS name, low, target_price AS target, created_at AS createdAt, last_sent_at AS lastSentAt, last_sent_price AS lastSentPrice FROM price_alerts WHERE user_id = ? ORDER BY id DESC",
    )
    .bind(u.id)
    .all<{ productId: string; low: number; target: number | null }>();
  const d = await db.prepare("SELECT COUNT(*) AS n FROM push_subs WHERE user_id = ?").bind(u.id).first<{ n: number }>();
  return json({ alerts: results.map((r) => ({ ...r, low: !!r.low })), devices: d?.n ?? 0 });
}

type Body = { productId?: string; productIds?: unknown; low?: boolean; target?: number | null; name?: string };

export async function onRequestPost(ctx: Ctx): Promise<Response> {
  const u = needUser(ctx);
  if (u instanceof Response) return u;
  const b = await readBody<Body>(ctx.request);
  if (!b) return fail("내용을 읽지 못했어요");
  const ids = Array.isArray(b.productIds) ? b.productIds : [b.productId];
  const productIds = [...new Set(ids.filter((x): x is string => typeof x === "string" && ID_RE.test(x)))];
  if (!productIds.length) return fail("상품을 찾지 못했어요");
  const low = b.low !== false;
  const target = b.target == null || b.target === 0 ? null : Math.round(Number(b.target));
  if (target !== null && !(target >= 100 && target <= 10_000_000)) return fail("목표 가격을 확인해 주세요");
  if (!low && target === null) return fail("알림 조건을 하나 이상 골라 주세요");

  await alertsReady(ctx.env);
  const db = ctx.env.DB;
  const existing = await db.prepare("SELECT product_id FROM price_alerts WHERE user_id = ?").bind(u.id).all<{ product_id: string }>();
  const known = new Set(existing.results.map((r) => r.product_id));
  const room = Math.max(0, ALERTS_MAX - known.size);

  if (productIds.length > 1) {
    // 여러 개를 한꺼번에: 이미 신청한 상품은 그대로 두고(목표가 유지), 남은 자리만큼만 저점 알림으로 새로 넣는다
    const fresh = productIds.filter((id) => !known.has(id)).slice(0, room);
    if (fresh.length) await db.batch(fresh.map((id) => db.prepare("INSERT OR IGNORE INTO price_alerts (user_id, product_id, low, target_price) VALUES (?, ?, 1, NULL)").bind(u.id, id)));
    return json({ ok: true, added: fresh.length, already: productIds.filter((id) => known.has(id)).length, full: productIds.length - fresh.length - productIds.filter((id) => known.has(id)).length });
  }
  const pid = productIds[0];
  if (!known.has(pid) && room <= 0) return fail(`가격 알림은 ${ALERTS_MAX}개까지 받을 수 있어요`);
  await db
    .prepare(
      `INSERT INTO price_alerts (user_id, product_id, product_name, low, target_price) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (user_id, product_id) DO UPDATE SET product_name = excluded.product_name, low = excluded.low, target_price = excluded.target_price`,
    )
    // 상품 이름은 알림 관리 화면에 보여 주는 용도 (같은 제품의 다른 용량 상품은 목록 파일에 없어서)
    .bind(u.id, pid, typeof b.name === "string" ? b.name.slice(0, 200) : null, low ? 1 : 0, target)
    .run();
  return json({ ok: true, added: known.has(pid) ? 0 : 1 });
}

export async function onRequestDelete(ctx: Ctx): Promise<Response> {
  const u = needUser(ctx);
  if (u instanceof Response) return u;
  const url = new URL(ctx.request.url);
  await alertsReady(ctx.env);
  if (url.searchParams.get("all") === "1") {
    await ctx.env.DB.prepare("DELETE FROM price_alerts WHERE user_id = ?").bind(u.id).run();
    return json({ ok: true });
  }
  const pid = url.searchParams.get("productId") ?? "";
  if (!ID_RE.test(pid)) return fail("상품을 찾지 못했어요");
  await ctx.env.DB.prepare("DELETE FROM price_alerts WHERE user_id = ? AND product_id = ?").bind(u.id, pid).run();
  return json({ ok: true });
}
