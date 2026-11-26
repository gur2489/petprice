// 카카오 로그인 완료: 회원번호로 가입·로그인하고 원래 화면으로 돌려보낸다
import { getCookie, randomNickname, sessionCookie, setCookie, type Ctx } from "../../../../server/core";
import { safeNext } from "./login";

export async function onRequestGet({ request, env }: Ctx): Promise<Response> {
  const url = new URL(request.url);
  const [state, nextRaw] = (getCookie(request, "pp_state") ?? "").split("|");
  const next = safeNext(nextRaw ?? null);
  const back = (msg: string) => Response.redirect(`${url.origin}/community/?login_error=${encodeURIComponent(msg)}`, 302);

  if (url.searchParams.get("error")) return back("로그인을 취소했어요");
  const code = url.searchParams.get("code");
  if (!code || !state || state !== url.searchParams.get("state")) return back("로그인 정보가 맞지 않아요. 다시 시도해 주세요");

  const form = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: env.KAKAO_REST_KEY ?? "",
    redirect_uri: `${url.origin}/api/auth/kakao/callback`,
    code,
  });
  if (env.KAKAO_CLIENT_SECRET) form.set("client_secret", env.KAKAO_CLIENT_SECRET);
  const tok = await fetch("https://kauth.kakao.com/oauth/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded;charset=utf-8" },
    body: form,
  });
  if (!tok.ok) return back("카카오 로그인에 실패했어요");
  const { access_token } = (await tok.json()) as { access_token: string };
  const me = await fetch("https://kapi.kakao.com/v2/user/me", { headers: { authorization: `Bearer ${access_token}` } });
  if (!me.ok) return back("카카오 회원 정보를 받지 못했어요");
  const kakaoId = String(((await me.json()) as { id: number }).id);

  // 카카오 닉네임은 쓰지 않는다 (실명일 수 있음). 처음 오면 사이트용 닉네임을 지어 준다.
  await env.DB.prepare("INSERT INTO users (kakao_id, nickname) VALUES (?, ?) ON CONFLICT (kakao_id) DO NOTHING").bind(kakaoId, randomNickname()).run();
  const user = await env.DB.prepare("SELECT id FROM users WHERE kakao_id = ?").bind(kakaoId).first<{ id: number }>();

  const headers = new Headers({ location: `${url.origin}${next}` });
  headers.append("set-cookie", await sessionCookie(env, user!.id));
  headers.append("set-cookie", setCookie("pp_state", "", 0));
  return new Response(null, { status: 302, headers });
}
