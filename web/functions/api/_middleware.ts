// 모든 /api 요청이 거친다: 서버 준비 확인, 다른 사이트에서 보낸 요청 차단, 로그인 사용자 확인
import { fail, loadUser, type Ctx } from "../../server/core";

export async function onRequest(ctx: Ctx): Promise<Response> {
  const { request, env } = ctx;
  if (!env.DB || !env.SESSION_SECRET) return fail("서버를 준비하고 있어요", 503);
  // /api/sizes 는 쿠키가 아니라 관리자 키(Authorization 헤더)로만 쓰기를 허용한다. 확장 프로그램이 다른 출처에서 보낸다.
  const path = new URL(request.url).pathname;
  // /api/manual-prices, /api/adds 도 같다 (확장 프로그램이 관리자 키로 보낸다)
  // /api/cron/* 은 Cloudflare 크론이 비밀 값(Authorization 헤더)으로 부른다
  // /api/alerts/sent 는 알림 발송 작업(GitHub Actions)이 관리자 키로 결과를 올린다
  const tokenOnly = path === "/api/sizes" || path === "/api/manual-prices" || path === "/api/adds" || path === "/api/alerts/sent" || path.startsWith("/api/cron/");
  if (request.method !== "GET" && request.method !== "HEAD" && request.method !== "OPTIONS" && !tokenOnly) {
    // 쿠키 로그인을 쓰므로, 다른 사이트에서 몰래 보낸 쓰기 요청을 막는다
    const origin = request.headers.get("origin");
    if (!origin || origin !== new URL(request.url).origin) return fail("허용되지 않은 요청이에요", 403);
  }
  ctx.data.user = await loadUser(env, request);
  try {
    return await ctx.next();
  } catch (e) {
    console.error(e);
    return fail("잠시 후 다시 시도해 주세요", 500);
  }
}
