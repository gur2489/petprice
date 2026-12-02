// 가격 알림 발송 시작 신호 (Cloudflare Worker 크론 mnbap-cron 이 매일 12:10·19:10 에 부른다. cron/ 폴더).
// 발송은 GitHub 작업(price-alerts.yml → tools/send_alerts.py)이 한다. Cloudflare 무료 요금제는 요청 한 번에
// 계산 10ms·외부 요청 50개까지라 푸시를 여기서 여러 건 보낼 수 없다. 이미 돌고 있으면 새로 시작하지 않는다.
import { fail, json, type Ctx } from "../../../server/core";
import { cronAuthorized, dispatchIfIdle } from "../../../server/github";

export async function onRequestPost({ env, request }: Ctx): Promise<Response> {
  if (!(await cronAuthorized(env, request))) return fail("허용되지 않은 요청이에요", 403);
  if (!env.GITHUB_TOKEN) return fail("GITHUB_TOKEN 이 없어요", 503);
  const r = await dispatchIfIdle(env.GITHUB_TOKEN, "price-alerts.yml");
  return r.error ? fail(r.error, 502) : json(r);
}
