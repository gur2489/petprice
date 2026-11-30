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

/** 작업(workflow)이 이미 돌고 있거나 기다리는 중이 아니면 workflow_dispatch 로 시작한다 */
export async function dispatchIfIdle(token: string, workflow: string): Promise<{ started: boolean; reason?: string; error?: string }> {
  for (const status of ["in_progress", "queued", "pending", "waiting", "requested"]) {
    const r = await gh(token, `workflows/${workflow}/runs?status=${status}&per_page=1`);
    if (!r.ok) return { started: false, error: `GitHub 응답 ${r.status} (작업 상태 확인)` };
    const d = (await r.json()) as { total_count?: number };
    if ((d.total_count ?? 0) > 0) return { started: false, reason: `${workflow} 이 이미 ${status} 상태` };
  }
  const r = await gh(token, `workflows/${workflow}/dispatches`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ref: "main" }),
  });
  if (r.status !== 204) return { started: false, error: `${workflow} 을 시작하지 못했어요 (GitHub 응답 ${r.status})` };
  return { started: true };
}
