// 최근 GitHub 작업 상태 (수집·관리자 반영·성분 채우기·배포): 시작 방식, 시각, 걸린 시간, 실패한 단계.
// Authorization: Bearer <CRON_SECRET> 일 때만 보인다. 점검용 (개인 정보 없음: 작업 이름·시각·단계 이름뿐).
import { fail, json, type Ctx } from "../../../server/core";
import { cronAuthorized, gh } from "../../../server/github";

const WORKFLOWS = ["collect-prices.yml", "apply-admin.yml", "fill-ingredients.yml", "deploy.yml"];

type Run = { id: number; run_number: number; event: string; status: string; conclusion: string | null; created_at: string; run_started_at: string; updated_at: string };
type Step = { name: string; conclusion: string | null; started_at: string | null; completed_at: string | null };
type Job = { name: string; conclusion: string | null; steps?: Step[] };

export async function onRequestGet({ env, request }: Ctx): Promise<Response> {
  if (!(await cronAuthorized(env, request))) return fail("허용되지 않은 요청이에요", 403);
  const token = env.GITHUB_TOKEN;
  if (!token) return fail("GITHUB_TOKEN 이 없어요", 503);
  const n = Math.min(Number(new URL(request.url).searchParams.get("n") ?? 15) || 15, 30);
  const out: Record<string, unknown> = {};
  for (const wf of WORKFLOWS) {
    const r = await gh(token, `workflows/${wf}/runs?per_page=${n}`);
    // 기간이 정해진 GitHub 토큰이면 만료 시각이 응답 머리말에 온다 (만료되면 [지금 반영]·매시간 수집 신호가 멈춘다)
    if (!("tokenExpires" in out)) out.tokenExpires = r.headers.get("github-authentication-token-expiration") ?? "만료일 없음(또는 알 수 없음)";
    if (!r.ok) {
      out[wf] = [{ error: `GitHub 응답 ${r.status}` }];
      continue;
    }
    const runs = ((await r.json()) as { workflow_runs?: Run[] }).workflow_runs ?? [];
    out[wf] = await Promise.all(
      runs.map(async (run) => {
        const base = {
          n: run.run_number,
          event: run.event,
          status: run.status,
          conclusion: run.conclusion,
          created: run.created_at,
          started: run.run_started_at,
          updated: run.updated_at,
        };
        // 실패·취소된 실행만 단계별 결과를 붙인다 (어느 단계에서 멈췄는지)
        if (wf === "deploy.yml" || run.conclusion === "success" || run.status !== "completed") return base;
        const j = await gh(token, `runs/${run.id}/jobs`);
        if (!j.ok) return base;
        const jobs = ((await j.json()) as { jobs?: Job[] }).jobs ?? [];
        return {
          ...base,
          jobs: jobs.map((x) => ({
            name: x.name,
            conclusion: x.conclusion,
            bad: (x.steps ?? []).filter((s) => s.conclusion && !["success", "skipped"].includes(s.conclusion)).map((s) => ({ step: s.name, conclusion: s.conclusion, started: s.started_at, completed: s.completed_at })),
            long: (x.steps ?? [])
              .filter((s) => s.started_at && s.completed_at && Date.parse(s.completed_at) - Date.parse(s.started_at) > 60_000)
              .map((s) => ({ step: s.name, min: Math.round((Date.parse(s.completed_at!) - Date.parse(s.started_at!)) / 60_000) })),
          })),
        };
      }),
    );
  }
  return json(out);
}
