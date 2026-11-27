// 쿠팡 페이지에서 읽은 값을 멍냥밥 서버에 보내고, 관리자 목록에서 누른 쿠팡 링크를 천천히 연다.
//
// 쿠팡 페이지를 짧은 시간에 많이 열면 쿠팡 보안 시스템이 IP를 잠시 막는다 (2026-11-27 "Access Denied"를 겪음).
// 그래서 관리자가 링크를 많이 눌러 놔도(또는 [다음 20개 줄 세우기]):
//   - 8~15초 사이 무작위 간격으로 하나씩 열고, 멍냥밥이 연 쿠팡 탭은 동시에 최대 2개까지만 둔다 (사람이 둘러보는 속도)
//   - 하루에 30개까지만 연다 (한국 날짜 기준)
//   - 쿠팡이 차단 화면("Access Denied", "사용권한이 없습니다")을 보이면 줄을 비우고 3시간 동안 새로 열지 않는다
//     (차단 화면이 다른 주소로 넘어가 content.js 가 못 볼 때를 위해, 멍냥밥이 연 탭의 제목·주소도 여기서 본다)
// 줄은 chrome.storage.session 에 두어, 확장 프로그램이 잠깐 쉬었다 깨어나도 이어서 연다.
const SITE = "https://mnbap.com";
const GAP_MIN_MS = 8000;
const GAP_MAX_MS = 15000;
const MAX_OPEN = 2;
const MAX_PER_DAY = 30; // 2026-11-28 천천히 자동으로 열어도 쿠팡이 IP를 막아서 150 → 30
const PAUSE_MS = 3 * 60 * 60 * 1000; // 차단 화면을 보면 3시간 쉰다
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
  const s = await chrome.storage.session.get(["queue", "nextAt", "pausedUntil"]);
  return { queue: s.queue || [], nextAt: s.nextAt || 0, pausedUntil: s.pausedUntil || 0 };
}

/** 한국 날짜 */
const kstDay = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);

/** 오늘 연 개수 (브라우저를 껐다 켜도 남게 storage.local) */
async function openedToday() {
  const { daily } = await chrome.storage.local.get("daily");
  return daily && daily.day === kstDay() ? daily.count : 0;
}
async function countOpen() {
  await chrome.storage.local.set({ daily: { day: kstDay(), count: (await openedToday()) + 1 } });
}

/** 관리자 화면에 대기 수·남은 시간·오늘 연 수를 알린다 */
async function report(st) {
  tellAdmin({ type: "queue", waiting: st.queue.length, pausedUntil: st.pausedUntil, today: await openedToday(), max: MAX_PER_DAY });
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
        await report({ ...st, queue: [] });
        return;
      }
      if (st.queue.length && (await openedToday()) >= MAX_PER_DAY) {
        await chrome.storage.session.set({ queue: [] }); // 오늘 몫을 다 열었다: 줄을 비운다
        await report({ ...st, queue: [] });
        return;
      }
      await report(st);
      if (!st.queue.length) return;
      if ((await openCount()) >= MAX_OPEN) return; // 탭이 닫히면(onRemoved) 다시 돈다
      const wait = st.nextAt - Date.now();
      if (wait > 0) {
        await new Promise((r) => setTimeout(r, Math.min(wait, 20000)));
        continue;
      }
      const [url, ...rest] = st.queue;
      const gap = GAP_MIN_MS + Math.random() * (GAP_MAX_MS - GAP_MIN_MS);
      await chrome.storage.session.set({ queue: rest, nextAt: Date.now() + gap });
      await countOpen();
      const tab = await chrome.tabs.create({ url, active: false });
      const { ours = [] } = await chrome.storage.session.get("ours");
      await chrome.storage.session.set({ ours: [...ours.slice(-50), tab.id] });
    }
  } finally {
    pumping = false;
  }
}

async function enqueue(url) {
  const st = await getState();
  if (Date.now() < st.pausedUntil || (await openedToday()) >= MAX_PER_DAY) {
    await report({ ...st, queue: [] });
    return;
  }
  if (!st.queue.includes(url)) await chrome.storage.session.set({ queue: [...st.queue, url] });
  pump();
}

chrome.tabs.onRemoved.addListener(() => pump());

// 멍냥밥이 연 탭이 차단 화면으로 넘어갔는지 본다 (한글 차단 안내는 상품 주소가 아닌 곳으로 넘어갈 수 있다)
const BLOCKED = /Access Denied|사용권한|권한이 없습니다/i;
async function pause(tabId) {
  const until = Date.now() + PAUSE_MS;
  await chrome.storage.session.set({ queue: [], pausedUntil: until });
  await report({ queue: [], pausedUntil: until });
  if (tabId) setTimeout(() => chrome.tabs.remove(tabId).catch(() => null), 3000);
}
chrome.tabs.onUpdated.addListener(async (tabId, info, tab) => {
  if (info.status !== "complete") return;
  const { ours = [] } = await chrome.storage.session.get("ours");
  if (!ours.includes(tabId)) return;
  const url = tab.url || "";
  const offPage = /coupang\.com/.test(url) && !/coupang\.com\/vp\/products\//.test(url);
  if (BLOCKED.test(tab.title || "") || offPage) pause(tabId);
});

// ---------- 메시지 ----------

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  // 저장 결과를 잠깐 보여 준 뒤 그 탭을 닫는다
  if (msg?.type === "close-me" && sender.tab?.id) {
    setTimeout(() => chrome.tabs.remove(sender.tab.id).catch(() => null), 1500);
    return;
  }
  // 쿠팡이 접속을 막았다: 줄을 비우고 한동안 열지 않는다
  if (msg?.type === "blocked") {
    pause(sender.tab?.id);
    return;
  }
  // 관리자 화면이 열리면 지금 대기 상태를 다시 알려 준다
  // (확장 프로그램이 잠깐 쉬었다 깨어난 경우 줄을 이어서 연다)
  if (msg?.type === "queue-status") {
    getState().then(report);
    pump();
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
      if (res.ok && b.price && b.priceOk !== false) await post("/api/manual-prices", { vendorItemId: b.vendorItemId, itemId: b.itemId, productId: b.productId, price: b.price, title: b.title });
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
