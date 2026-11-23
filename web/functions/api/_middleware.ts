// 모든 /api 요청이 거친다: 서버 준비 확인, 다른 사이트에서 보낸 요청 차단, 로그인 사용자 확인
import { fail, loadUser, type Ctx } from "../../server/core";

export async function onRequest(ctx: Ctx): Promise<Response> {
  const { request, env } = ctx;
  if (!env.DB || !env.SESSION_SECRET) return fail("서버를 준비하고 있어요", 503);
  if (request.method !== "GET" && request.method !== "HEAD") {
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
