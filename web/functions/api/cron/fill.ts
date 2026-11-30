// 매일 성분 채우기 시작 신호 (Cloudflare Worker 크론 mnbap-cron 이 15:05 에 부른다. cron/ 폴더).
// GitHub 예약 실행(schedule)은 늦거나 빠져서(2026-11-30 15:00 예약이 돌지 않음) 정확한 시각에 workflow_dispatch 로 시작한다.
// 쿠팡 API는 쓰지 않는 작업이다. 이미 돌고 있으면 새로 시작하지 않는다.
import { fail, json, type Ctx } from "../../../server/core";
import { cronAuthorized, dispatchIfIdle } from "../../../server/github";

export async function onRequestPost({ env, request }: Ctx): Promise<Response> {
  if (!(await cronAuthorized(env, request))) return fail("허용되지 않은 요청이에요", 403);
  if (!env.GITHUB_TOKEN) return fail("GITHUB_TOKEN 이 없어요", 503);
  const r = await dispatchIfIdle(env.GITHUB_TOKEN, "fill-ingredients.yml");
  return r.error ? fail(r.error, 502) : json(r);
}
