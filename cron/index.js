// mnbap-cron: 매시간 가격 수집 시작 신호를 보낸다 (Cloudflare Workers 크론).
// GitHub 예약 실행은 붐비면 몇 시간씩 늦거나 빠지기도 해서, 정확한 시각에 사이트 서버(/api/cron/collect)를 부르고
// 사이트 서버가 GitHub collect-prices 작업을 workflow_dispatch 로 시작한다. 쿠팡 API는 여기서 부르지 않는다.
// 비밀 값 CRON_SECRET 은 Pages(petprice)와 이 Worker 에 같은 값으로 넣는다.
export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(
      (async () => {
        const r = await fetch("https://mnbap.com/api/cron/collect", {
          method: "POST",
          headers: { authorization: `Bearer ${env.CRON_SECRET}`, "user-agent": "mnbap-cron" },
        });
        console.log(`collect 신호 ${r.status}: ${(await r.text()).slice(0, 200)}`);
      })(),
    );
  },
};
