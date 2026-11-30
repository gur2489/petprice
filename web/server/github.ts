// GitHub Actions API (저장소 gur2489/petprice). Pages 비밀 값 GITHUB_TOKEN: 이 저장소 Actions 읽기·쓰기만 준 토큰.
import type { Env } from "./core";

const REPO = "gur2489/petprice";

export const gh = (token: string, path: string, init: RequestInit = {}) =>
  fetch(`https://api.github.com/repos/${REPO}/actions/${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${token}`,
      accept: "application/vnd.github+json",
      "x-github-api-version": "2022-11-28",
      "user-agent": "mnbap-cron",
      ...(init.headers ?? {}),
    },
  });

/** 크론 요청인지: Authorization: Bearer <CRON_SECRET>. 비밀 값이 없으면 항상 거절. 길이와 상관없이 같은 시간에 비교한다 */
export async function cronAuthorized(env: Env, request: Request): Promise<boolean> {
  const secret = env.CRON_SECRET;
  if (!secret || secret.length < 32) return false;
  const given = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([crypto.subtle.digest("SHA-256", enc.encode(given)), crypto.subtle.digest("SHA-256", enc.encode(secret))]);
  const x = new Uint8Array(a);
  const y = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}
