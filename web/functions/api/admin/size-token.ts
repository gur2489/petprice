// 관리자: 용량 저장 확장 프로그램에 넣을 키 만들기 (만들 때 한 번만 보여 준다, 서버에는 해시만 저장)
import { fail, isAdmin, json, type Ctx } from "../../../server/core";
import { sha256, TOKEN_SQL } from "../sizes";

export async function onRequestPost({ env, data }: Ctx): Promise<Response> {
  if (!isAdmin(data.user)) return fail("관리자만 만들 수 있어요", 403);
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  const token = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  await env.DB.prepare(TOKEN_SQL).run();
  await env.DB.prepare("INSERT INTO admin_tokens (hash, user_id) VALUES (?, ?)").bind(await sha256(token), data.user!.id).run();
  return json({ token });
}
