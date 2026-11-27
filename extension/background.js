// 쿠팡 페이지에서 읽은 값을 멍냥밥 서버에 보낸다 (관리자 키를 붙여서).
const SITE = "https://mnbap.com";

/** 열려 있는 멍냥밥 관리자 화면에 결과를 알린다 (목록 새로 고침, 실패 표시) */
async function tellAdmin(result) {
  const tabs = await chrome.tabs.query({ url: "https://mnbap.com/admin/*" }).catch(() => []);
  for (const t of tabs) chrome.tabs.sendMessage(t.id, { type: "size-result", ...result }).catch(() => null);
}

async function post(path, body) {
  const { token } = await chrome.storage.local.get("token");
  if (!token) return { ok: false, error: "확장 프로그램 설정에 키를 넣어 주세요" };
  try {
    const r = await fetch(SITE + path, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
    const d = await r.json().catch(() => ({}));
    return r.ok ? { ok: true } : { ok: false, error: d.error || `서버 오류 ${r.status}` };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  // 저장 결과를 잠깐 보여 준 뒤 그 탭을 닫는다 (목록에서 다음 링크를 누르면 된다)
  if (msg?.type === "close-me" && sender.tab?.id) {
    setTimeout(() => chrome.tabs.remove(sender.tab.id).catch(() => null), 1500);
    return;
  }
  // 쿠팡 페이지에서 값을 못 읽은 경우: 관리자 화면에 실패로 표시
  if (msg?.type === "size-fail") {
    tellAdmin({ vendorItemId: msg.vendorItemId, ok: false, error: msg.error });
    return;
  }
  // 관리자 화면·목록에서 누른 쿠팡 링크를 지금 화면을 바꾸지 않고 뒤쪽 탭으로 연다
  if (msg?.type === "open-bg" && /^https:\/\/www\.coupang\.com\/vp\/products\/\d+.*#mnbap(-price)?=/.test(msg.url || "")) {
    chrome.tabs.create({ url: msg.url, active: false });
    return;
  }
  // 용량 저장 (판매가도 함께 가격 기록으로 저장해, 용량을 확인한 상품은 그날 가격도 확인한 것으로 친다)
  if (msg?.type === "save-size") {
    const b = msg.body || {};
    post("/api/sizes", b).then(async (res) => {
      if (res.ok && b.price) await post("/api/manual-prices", { vendorItemId: b.vendorItemId, itemId: b.itemId, productId: b.productId, price: b.price, title: b.title });
      tellAdmin({ vendorItemId: b.vendorItemId, ...res });
      reply(res);
    });
    return true; // 비동기 응답
  }
  // 가격 저장
  if (msg?.type === "save-price") {
    const b = msg.body || {};
    post("/api/manual-prices", b).then((res) => {
      tellAdmin({ vendorItemId: b.vendorItemId, ...res });
      reply(res);
    });
    return true;
  }
});
