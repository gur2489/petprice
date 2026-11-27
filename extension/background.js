// 쿠팡 페이지에서 읽은 값을 멍냥밥 서버에 보내고, 관리자 목록에서 누른 쿠팡 링크를 천천히 연다.
//
// 쿠팡 페이지를 짧은 시간에 많이 열면 쿠팡 보안 시스템이 IP를 잠시 막는다 (2026-11-27 "Access Denied"를 겪음).
// 그래서 관리자가 링크를 빨리 눌러도:
//   - 4초에 하나씩만 열고, 멍냥밥이 연 쿠팡 탭은 동시에 최대 3개까지만 둔다 (나머지는 줄 서서 기다린다)
//   - 쿠팡이 "Access Denied"를 보이면 줄을 비우고 1시간 동안 새로 열지 않는다
// 줄은 chrome.storage.session 에 두어, 확장 프로그램이 잠깐 쉬었다 깨어나도 이어서 연다.
const SITE = "https://mnbap.com";
const GAP_MS = 4000;
const MAX_OPEN = 3;
const PAUSE_MS = 60 * 60 * 1000;
const OURS = /^https:\/\/www\.coupang\.com\/vp\/products\/\d+.*#mnbap(-price)?=/;

/** 열려 있는 멍냥밥 관리자 화면에 알린다 (결과·대기 수·차단) */
async function tellAdmin(msg) {
  const tabs = await chrome.tabs.query({ url: "https://mnbap.com/admin/*" }).catch(() => []);
  for (const t of tabs) chrome.tabs.sendMessage(t.id, msg).catch(() => null);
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

// ---------- 천천히 열기 ----------

async function getState() {
  const s = await chrome.storage.session.get(["queue", "lastOpen", "pausedUntil"]);
  return { queue: s.queue || [], lastOpen: s.lastOpen || 0, pausedUntil: s.pausedUntil || 0 };
}

async function openCount() {
  const tabs = await chrome.tabs.query({ url: "https://www.coupang.com/*" }).catch(() => []);
  return tabs.filter((t) => OURS.test(t.url || t.pendingUrl || "")).length;
}

let pumping = false;
async function pump() {
  if (pumping) return;
  pumping = true;
  try {
    for (;;) {
      const st = await getState();
      if (Date.now() < st.pausedUntil) {
        if (st.queue.length) await chrome.storage.session.set({ queue: [] });
        tellAdmin({ type: "queue", waiting: 0, pausedUntil: st.pausedUntil });
        return;
      }
      tellAdmin({ type: "queue", waiting: st.queue.length });
      if (!st.queue.length) return;
      if ((await openCount()) >= MAX_OPEN) return; // 탭이 닫히면(onRemoved) 다시 돈다
      const wait = GAP_MS - (Date.now() - st.lastOpen);
      if (wait > 0) {
        await new Promise((r) => setTimeout(r, wait));
        continue;
      }
      const [url, ...rest] = st.queue;
      await chrome.storage.session.set({ queue: rest, lastOpen: Date.now() });
      await chrome.tabs.create({ url, active: false });
    }
  } finally {
    pumping = false;
  }
}

async function enqueue(url) {
  const st = await getState();
  if (Date.now() < st.pausedUntil) {
    tellAdmin({ type: "queue", waiting: 0, pausedUntil: st.pausedUntil });
    return;
  }
  if (!st.queue.includes(url)) await chrome.storage.session.set({ queue: [...st.queue, url] });
  pump();
}

chrome.tabs.onRemoved.addListener(() => pump());

// ---------- 메시지 ----------

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  // 저장 결과를 잠깐 보여 준 뒤 그 탭을 닫는다
  if (msg?.type === "close-me" && sender.tab?.id) {
    setTimeout(() => chrome.tabs.remove(sender.tab.id).catch(() => null), 1500);
    return;
  }
  // 쿠팡이 접속을 막았다: 줄을 비우고 한동안 열지 않는다
  if (msg?.type === "blocked") {
    const until = Date.now() + PAUSE_MS;
    chrome.storage.session.set({ queue: [], pausedUntil: until }).then(() => tellAdmin({ type: "queue", waiting: 0, pausedUntil: until }));
    if (sender.tab?.id) setTimeout(() => chrome.tabs.remove(sender.tab.id).catch(() => null), 3000);
    return;
  }
  // 쿠팡 페이지에서 값을 못 읽은 경우: 관리자 화면에 실패로 표시
  if (msg?.type === "size-fail") {
    tellAdmin({ type: "size-result", vendorItemId: msg.vendorItemId, ok: false, error: msg.error });
    return;
  }
  // 관리자 화면·목록에서 누른 쿠팡 링크: 줄 세워 뒤쪽 탭으로 연다
  if (msg?.type === "open-bg" && OURS.test(msg.url || "")) {
    enqueue(msg.url);
    return;
  }
  // 용량 저장 (판매가도 함께 가격 기록으로 저장해, 용량을 확인한 상품은 그날 가격도 확인한 것으로 친다)
  if (msg?.type === "save-size") {
    const b = msg.body || {};
    post("/api/sizes", b).then(async (res) => {
      if (res.ok && b.price) await post("/api/manual-prices", { vendorItemId: b.vendorItemId, itemId: b.itemId, productId: b.productId, price: b.price, title: b.title });
      tellAdmin({ type: "size-result", vendorItemId: b.vendorItemId, ...res });
      reply(res);
    });
    return true; // 비동기 응답
  }
  // 가격 저장
  if (msg?.type === "save-price") {
    const b = msg.body || {};
    post("/api/manual-prices", b).then((res) => {
      tellAdmin({ type: "size-result", vendorItemId: b.vendorItemId, ...res });
      reply(res);
    });
    return true;
  }
});
