// 사라진 비교 주소 처리 (2026-12-22)
// 왜: 비교 페이지(/vs/상품A-vs-상품B/)는 상품이 바뀌면 짝이 바뀌어 없어진다. 검색 로봇이 예전 주소로 오면 404가 쌓여
//     네이버 사이트 진단에 '접근 불가'로 잡혔다. 없어진 주소는 두 상품 중 남아 있는 상품 페이지로 영구 이동(301)시킨다.
// /vs/* 만 Worker 가 먼저 받는다 (wrangler.worker.jsonc 의 run_worker_first). 있는 페이지는 그대로 정적 파일을 내보낸다.
type VsCtx = { request: Request; env: { ASSETS: { fetch: (input: Request | string) => Promise<Response> } }; next: () => Promise<Response> };

const PAIR = /^\/vs\/([A-Za-z0-9_-]+?)-vs-([A-Za-z0-9_-]+?)\/?$/;

export async function onRequest(ctx: VsCtx): Promise<Response> {
  const res = await ctx.next();
  if (res.status !== 404 || (ctx.request.method !== "GET" && ctx.request.method !== "HEAD")) return res;
  const url = new URL(ctx.request.url);
  const m = url.pathname.match(PAIR);
  if (m) {
    for (const id of [m[1], m[2]]) {
      const target = new URL(`/p/${id}/`, url.origin).toString();
      const page = await ctx.env.ASSETS.fetch(target);
      if (page.status === 200) return Response.redirect(target, 301);
    }
  }
  return Response.redirect(new URL("/vs/", url.origin).toString(), 301);
}
