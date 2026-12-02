// mnbap-cron: 정해진 시각에 GitHub 작업 시작 신호를 보낸다 (Cloudflare Workers 크론).
// GitHub 예약 실행은 붐비면 몇 시간씩 늦거나 빠지기도 해서, 정확한 시각에 사이트 서버를 부르고
// 사이트 서버가 GitHub 작업을 workflow_dispatch 로 시작한다 (이미 돌고 있으면 건너뜀). 쿠팡 API는 여기서 부르지 않는다.
// - "5 * * * *"   매시간 5분: 가격 수집 (/api/cron/collect)
// - "35 6 * * *"  매일 15:35(한국): 성분 채우기 (/api/cron/fill)
// - "10 3,10 * * *" 매일 12:10·19:10(한국): 가격 알림 발송 (/api/cron/alerts → price-alerts.yml)
// 비밀 값 CRON_SECRET 은 Pages(petprice)와 이 Worker 에 같은 값으로 넣는다.
const PATHS = { "5 * * * *": "/api/cron/collect", "35 6 * * *": "/api/cron/fill", "10 3,10 * * *": "/api/cron/alerts" };

export default {
  async scheduled(event, env, ctx) {
    const path = PATHS[event.cron];
    if (!path) return console.log(`모르는 예약: ${event.cron}`);
    ctx.waitUntil(
      (async () => {
        const r = await fetch(`https://mnbap.com${path}`, {
          method: "POST",
          headers: { authorization: `Bearer ${env.CRON_SECRET}`, "user-agent": "mnbap-cron" },
        });
        console.log(`${path} 신호 ${r.status}: ${(await r.text()).slice(0, 200)}`);
      })(),
    );
  },
};
