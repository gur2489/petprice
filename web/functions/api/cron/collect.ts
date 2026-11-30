// 매시간 가격 수집 시작 신호 (Cloudflare Worker 크론 mnbap-cron 이 부른다. cron/ 폴더).
// GitHub 예약 실행(schedule)은 붐비면 몇 시간씩 늦거나 빠지기도 해서, 정확한 시각에 workflow_dispatch 로 시작한다.
// 쿠팡 API는 여기서 부르지 않는다: GitHub 작업(collect-prices)만 부른다.
// - Authorization: Bearer <CRON_SECRET> 일 때만 동작 (Pages 비밀 값, Worker 비밀 값이 같아야 한다)
// - 수집 작업이 이미 돌고 있거나 기다리는 중이면 새로 시작하지 않는다 (같은 대기열의 apply-admin 을 밀어내지 않게)
import { fail, json, type Ctx } from "../../../server/core";
import { cronAuthorized, gh } from "../../../server/github";

const WORKFLOW = "collect-prices.yml";

export async function onRequestPost({ env, request }: Ctx): Promise<Response> {
  if (!(await cronAuthorized(env, request))) return fail("허용되지 않은 요청이에요", 403);
  const token = env.GITHUB_TOKEN;
  if (!token) return fail("GITHUB_TOKEN 이 없어요", 503);

  // 이미 돌고 있거나 기다리는 수집 작업이 있으면 건너뛴다
  for (const status of ["in_progress", "queued", "pending", "waiting", "requested"]) {
    const r = await gh(token, `workflows/${WORKFLOW}/runs?status=${status}&per_page=1`);
    if (!r.ok) return fail(`GitHub 응답 ${r.status} (작업 상태 확인)`, 502);
    const d = (await r.json()) as { total_count?: number };
    if ((d.total_count ?? 0) > 0) return json({ started: false, reason: `수집 작업이 이미 ${status} 상태` });
  }
  const r = await gh(token, `workflows/${WORKFLOW}/dispatches`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ref: "main" }),
  });
  if (r.status !== 204) return fail(`수집 작업을 시작하지 못했어요 (GitHub 응답 ${r.status})`, 502);
  return json({ started: true });
}
