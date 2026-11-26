// 관리자: [지금 반영] — GitHub의 apply-admin 작업(관리자 수정 반영 → 배포)을 시작하고, 진행 상태를 알려 준다.
// Cloudflare Pages 비밀 값 GITHUB_TOKEN 이 필요하다 (petprice 저장소만, Actions: Read and write 권한만 준 토큰).
import { fail, isAdmin, json, type Ctx } from "../../../server/core";

const REPO = "gur2489/petprice";
const WORKFLOW = "apply-admin.yml";

const gh = (token: string, path: string, init: RequestInit = {}) =>
  fetch(`https://api.github.com/repos/${REPO}/actions/${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${token}`,
      accept: "application/vnd.github+json",
      "x-github-api-version": "2022-11-28",
      "user-agent": "mnbap-admin",
      ...(init.headers ?? {}),
    },
  });

/** 가장 최근 반영 작업 상태 */
export async function onRequestGet({ env, data }: Ctx): Promise<Response> {
  if (!isAdmin(data.user)) return fail("관리자만 볼 수 있어요", 403);
  const token = env.GITHUB_TOKEN;
  if (!token) return json({ ready: false });
  const r = await gh(token, `workflows/${WORKFLOW}/runs?per_page=1`);
  if (!r.ok) return json({ ready: true, error: `GitHub 응답 ${r.status}` });
  const d = (await r.json()) as { workflow_runs?: { status: string; conclusion: string | null; created_at: string; html_url: string }[] };
  const run = d.workflow_runs?.[0];
  return json({ ready: true, run: run ? { status: run.status, conclusion: run.conclusion, createdAt: run.created_at, url: run.html_url } : null });
}

/** 반영 작업 시작 */
export async function onRequestPost({ env, data }: Ctx): Promise<Response> {
  if (!isAdmin(data.user)) return fail("관리자만 할 수 있어요", 403);
  const token = env.GITHUB_TOKEN;
  if (!token) return fail("GitHub 토큰(GITHUB_TOKEN)이 아직 설정되지 않았어요. 내일 아침 자동으로 반영돼요.", 503);
  const r = await gh(token, `workflows/${WORKFLOW}/dispatches`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ref: "main" }),
  });
  if (r.status !== 204) return fail(`반영 작업을 시작하지 못했어요 (GitHub 응답 ${r.status})`, 502);
  return json({ ok: true });
}
