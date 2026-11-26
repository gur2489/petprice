// 로컬 개발 전용 로그인 (카카오 없이 화면 시험). 배포 환경에는 DEV_LOGIN 이 없어서 동작하지 않는다.
import { fail, randomNickname, sessionCookie, type Ctx } from "../../../server/core";

export async function onRequestGet({ request, env }: Ctx): Promise<Response> {
  const url = new URL(request.url);
  if (env.DEV_LOGIN !== "1" || !["localhost", "127.0.0.1"].includes(url.hostname)) return fail("not found", 404);
  const id = url.searchParams.get("as") ?? "dev1";
  await env.DB.prepare("INSERT INTO users (kakao_id, nickname, role) VALUES (?, ?, ?) ON CONFLICT (kakao_id) DO NOTHING")
    .bind(`dev:${id}`, randomNickname(), url.searchParams.get("admin") ? "admin" : "user")
    .run();
  const u = await env.DB.prepare("SELECT id FROM users WHERE kakao_id = ?").bind(`dev:${id}`).first<{ id: number }>();
  return new Response(null, { status: 302, headers: { location: url.searchParams.get("next") ?? "/community/", "set-cookie": await sessionCookie(env, u!.id) } });
}
