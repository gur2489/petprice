// 가격 알림 API (Cloudflare Pages Functions). 아직 배포되지 않는 폴더에 둔다.
// 켜는 법: docs/PRICE_ALERTS.md 의 '켜는 순서'. 이 파일을 web/functions/api/alerts/ 로 옮기면 동작한다.

type D1Result<T> = { results: T[] };
type D1Stmt = { bind(...v: unknown[]): D1Stmt; run(): Promise<unknown>; all<T>(): Promise<D1Result<T>>; first<T>(): Promise<T | null> };
type Env = {
  DB: { prepare(sql: string): D1Stmt };
  RESEND_API_KEY: string;
  TURNSTILE_SECRET: string;
  ALERTS_SECRET: string;
  MAIL_FROM: string; // 예: "펫프라이스 <alert@도메인>"
};
type Ctx = { request: Request; env: Env; params: { path?: string[] } };

type Sub = { id: number; email: string; product_id: string; kind: "target" | "low"; target_price: number | null; token: string; last_notified_at: string | null; last_notified_price: number | null };
/** 사이트가 빌드 때 만드는 /price-index.json 한 줄 */
type PriceRow = { name: string; current: number; min30: number; avg30: number; asOf: string; stale: boolean };

const MAX_PER_EMAIL = 30;
const COOLDOWN_DAYS = 7;
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8" } });
const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;
const token = () => [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, "0")).join("");

async function sendMail(env: Env, to: string, subject: string, html: string) {
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ from: env.MAIL_FROM, to, subject, html }),
  });
  if (!r.ok) throw new Error(`메일 발송 실패 ${r.status}`);
}

async function humanCheck(env: Env, tokenValue: string, ip: string | null) {
  const body = new FormData();
  body.append("secret", env.TURNSTILE_SECRET);
  body.append("response", tokenValue);
  if (ip) body.append("remoteip", ip);
  const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
  return ((await r.json()) as { success: boolean }).success;
}

async function subscribe({ request, env }: Ctx) {
  const origin = new URL(request.url).origin;
  const b = (await request.json().catch(() => null)) as { email?: string; productId?: string; kind?: string; target?: number; turnstileToken?: string } | null;
  const email = b?.email?.trim().toLowerCase() ?? "";
  if (!EMAIL_RE.test(email)) return json({ error: "이메일 주소를 확인해 주세요" }, 400);
  if (!b?.productId || !/^\w{4,40}$/.test(b.productId)) return json({ error: "상품 정보가 올바르지 않아요" }, 400);
  if (b.kind !== "target" && b.kind !== "low") return json({ error: "알림 종류를 골라 주세요" }, 400);
  if (b.kind === "target" && !(Number.isInteger(b.target) && b.target! > 0)) return json({ error: "목표 가격을 입력해 주세요" }, 400);
  if (!(await humanCheck(env, b.turnstileToken ?? "", request.headers.get("cf-connecting-ip")))) return json({ error: "자동 입력 확인에 실패했어요" }, 400);

  const count = await env.DB.prepare("SELECT COUNT(*) AS n FROM subscriptions WHERE email = ?").bind(email).first<{ n: number }>();
  if ((count?.n ?? 0) >= MAX_PER_EMAIL) return json({ error: `알림은 ${MAX_PER_EMAIL}개까지 받을 수 있어요` }, 400);

  const t = token();
  await env.DB.prepare(
    `INSERT INTO subscriptions (email, product_id, kind, target_price, token) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (email, product_id, kind) DO UPDATE SET target_price = excluded.target_price`,
  )
    .bind(email, b.productId, b.kind, b.kind === "target" ? b.target : null, t)
    .run();
  const row = await env.DB.prepare("SELECT token, verified FROM subscriptions WHERE email = ? AND product_id = ? AND kind = ?")
    .bind(email, b.productId, b.kind)
    .first<{ token: string; verified: number }>();
  if (row && !row.verified) {
    await sendMail(
      env,
      email,
      "[펫프라이스] 가격 알림 신청을 확인해 주세요",
      `<p>아래 버튼을 누르면 가격 알림이 시작돼요.</p><p><a href="${origin}/api/alerts/verify?token=${row.token}">알림 신청 확인</a></p><p style="color:#888">신청하지 않으셨다면 이 메일을 무시하세요. 7일 뒤 자동으로 지워져요.</p>`,
    );
  }
  return json({ ok: true, needVerify: !row?.verified });
}

async function verify({ request, env }: Ctx) {
  const url = new URL(request.url);
  const t = url.searchParams.get("token") ?? "";
  await env.DB.prepare("UPDATE subscriptions SET verified = 1 WHERE token = ?").bind(t).run();
  return Response.redirect(`${url.origin}/alerts/?done=verify`, 302);
}

async function unsubscribe({ request, env }: Ctx) {
  const url = new URL(request.url);
  const t = url.searchParams.get("token") ?? "";
  await env.DB.prepare("DELETE FROM subscriptions WHERE token = ?").bind(t).run();
  return Response.redirect(`${url.origin}/alerts/?done=unsubscribe`, 302);
}

/** 수집기가 매일 가격을 기록한 뒤 부른다 */
async function check({ request, env }: Ctx) {
  if (request.headers.get("x-alerts-secret") !== env.ALERTS_SECRET) return json({ error: "forbidden" }, 403);
  const origin = new URL(request.url).origin;
  const prices = (await (await fetch(`${origin}/price-index.json`)).json()) as Record<string, PriceRow>;
  await env.DB.prepare("DELETE FROM subscriptions WHERE verified = 0 AND created_at < datetime('now', '-7 days')").run();
  const { results } = await env.DB.prepare("SELECT * FROM subscriptions WHERE verified = 1").all<Sub>();

  let sent = 0;
  for (const s of results) {
    const p = prices[s.product_id];
    if (!p || p.stale) continue;
    const hit = s.kind === "target" ? p.current <= (s.target_price ?? 0) : p.current <= p.min30 && p.current <= p.avg30 * 0.97;
    if (!hit) continue;
    const recent = s.last_notified_at && Date.now() - Date.parse(s.last_notified_at + "Z") < COOLDOWN_DAYS * 86_400_000;
    if (recent && s.last_notified_price !== null && p.current >= s.last_notified_price) continue;

    const why = s.kind === "target" ? `목표 ${won(s.target_price!)} 이하가 됐어요` : "최근 30일 중 가장 싸요";
    await sendMail(
      env,
      s.email,
      `[펫프라이스] ${p.name} ${won(p.current)} · ${why}`,
      `<p><b>${p.name}</b></p><p style="font-size:20px"><b>${won(p.current)}</b> (${why})</p>
       <p><a href="${origin}/p/${s.product_id}/">가격 그래프 보기</a></p>
       <p style="color:#888">${p.asOf} 쿠팡 기준 가격이에요. 지금 가격과 다를 수 있어요.<br>
       <a href="${origin}/api/alerts/unsubscribe?token=${s.token}">이 알림 그만 받기</a></p>`,
    );
    await env.DB.prepare("UPDATE subscriptions SET last_notified_at = datetime('now'), last_notified_price = ? WHERE id = ?").bind(p.current, s.id).run();
    sent++;
  }
  return json({ ok: true, checked: results.length, sent });
}

export async function onRequest(ctx: Ctx): Promise<Response> {
  const route = `${ctx.request.method} ${(ctx.params.path ?? []).join("/")}`;
  try {
    switch (route) {
      case "POST subscribe":
        return await subscribe(ctx);
      case "GET verify":
        return await verify(ctx);
      case "GET unsubscribe":
        return await unsubscribe(ctx);
      case "POST check":
        return await check(ctx);
      default:
        return json({ error: "not found" }, 404);
    }
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "오류" }, 500);
  }
}
