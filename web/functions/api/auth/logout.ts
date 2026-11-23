import { clearSessionCookie, json } from "../../../server/core";

export async function onRequestPost(): Promise<Response> {
  return json({ ok: true }, 200, { "set-cookie": clearSessionCookie() });
}
