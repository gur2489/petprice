// 카카오 로그인 시작: 카카오 동의 화면으로 보낸다
import { fail, setCookie, type Ctx } from "../../../../server/core";

/** 로그인 후 돌아갈 주소 (같은 사이트 안의 경로만) */
export function safeNext(v: string | null) {
  return v && v.startsWith("/") && !v.startsWith("//") ? v : "/community/";
}

export async function onRequestGet({ request, env }: Ctx): Promise<Response> {
  if (!env.KAKAO_REST_KEY) return fail("카카오 로그인을 준비하고 있어요", 503);
  const url = new URL(request.url);
  const state = crypto.randomUUID();
  const next = safeNext(url.searchParams.get("next"));
  const auth = new URL("https://kauth.kakao.com/oauth/authorize");
  auth.searchParams.set("client_id", env.KAKAO_REST_KEY);
  auth.searchParams.set("redirect_uri", `${url.origin}/api/auth/kakao/callback`);
  auth.searchParams.set("response_type", "code");
  auth.searchParams.set("state", state);
  const headers = new Headers({ location: auth.toString() });
  headers.append("set-cookie", setCookie("pp_state", `${state}|${next}`, 600));
  return new Response(null, { status: 302, headers });
}
