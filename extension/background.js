// 쿠팡 페이지에서 읽은 용량을 멍냥밥 서버에 보낸다 (관리자 키를 붙여서).
const API = "https://mnbap.com/api/sizes";

/** 열려 있는 멍냥밥 관리자 화면에 결과를 알린다 (목록 새로 고침, 실패 표시) */
async function tellAdmin(result) {
  const tabs = await chrome.tabs.query({ url: "https://mnbap.com/admin/*" }).catch(() => []);
  for (const t of tabs) chrome.tabs.sendMessage(t.id, { type: "size-result", ...result }).catch(() => null);
}

// ---------- 성분 이미지 읽기 (OCR) ----------
const OCR_API = "https://mnbap.com/api/ocr";

async function ensureOffscreen() {
  if (await chrome.offscreen.hasDocument()) return;
  await chrome.offscreen.createDocument({
    url: "offscreen.html",
    reasons: ["WORKERS"],
    justification: "쿠팡 상세 이미지의 성분표 글자를 읽는다 (Tesseract OCR)",
  });
}

/** OCR 결과 중 성분 수치가 2개 이상 나온 이미지를 관리자 확인 후보로 서버에 올린다 */
async function postOcr(job, results) {
  const { token } = await chrome.storage.local.get("token");
  const good = results.filter((r) => !r.error && r.found >= 2).sort((a, b) => b.found - a.found).slice(0, 3);
  let saved = 0;
  for (const r of good) {
    try {
      const res = await fetch(OCR_API, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ productId: job.ourId, vendorItemId: job.vendorItemId, ...r }),
      });
      if (res.ok) saved++;
    } catch {
      // 다음 후보
    }
  }
  // 실패하면 어디서 막혔는지 알 수 있게 읽은 장 수·찾은 수치·오류를 함께 알린다
  const errors = results.filter((r) => r.error);
  const best = Math.max(0, ...results.filter((r) => !r.error).map((r) => r.found || 0));
  const why = saved
    ? ""
    : `성분표 글자를 찾지 못했어요 (이미지 ${job.urls.length}장 읽음, 한 장에서 찾은 성분 수치 최대 ${best}개` +
      (errors.length ? `, 오류 ${errors.length}장: ${errors[0].error}` : "") +
      (good.length && !saved ? ", 서버 저장 실패 (확장 프로그램 키 확인)" : "") +
      ")";
  tellAdmin({ vendorItemId: job.vendorItemId, ok: saved > 0, ocr: true, error: why });
  // 실패하면 원인 분석용 기록을 남긴다 (모은 이미지 주소와 읽은 글자 앞부분, 관리자만 볼 수 있음)
  if (!saved) {
    fetch(OCR_API, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({
        debug: true,
        productId: job.ourId,
        pageUrl: job.pageUrl,
        urls: job.urls,
        allUrls: (job.allUrls || []).slice(0, 80),
        images: results.map((r) => ({ url: r.imageUrl, found: r.found || 0, error: r.error || null, text: (r.debugText || r.text || "").slice(0, 200) })),
      }),
    }).catch(() => null);
  }
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg?.type === "ocr" && msg.body?.urls?.length) {
    ensureOffscreen()
      .then(() => chrome.runtime.sendMessage({ type: "ocr-run", target: "offscreen", job: msg.body }))
      .catch((e) => tellAdmin({ vendorItemId: msg.body.vendorItemId, ok: false, ocr: true, error: `글자 읽기 준비 실패: ${e}` }));
    return;
  }
  if (msg?.type === "ocr-done") {
    postOcr(msg.job, msg.results || []);
    return;
  }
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
  if (msg?.type === "open-bg" && /^https:\/\/www\.coupang\.com\/vp\/products\/\d+.*#mnbap=/.test(msg.url || "")) {
    chrome.tabs.create({ url: msg.url, active: false });
    return;
  }
  if (msg?.type !== "save-size") return;
  const vendorItemId = msg.body?.vendorItemId;
  chrome.storage.local.get("token").then(async ({ token }) => {
    let res;
    if (!token) res = { ok: false, error: "확장 프로그램 설정에 키를 넣어 주세요" };
    else {
      try {
        const r = await fetch(API, {
          method: "POST",
          headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
          body: JSON.stringify(msg.body),
        });
        const d = await r.json().catch(() => ({}));
        res = r.ok ? { ok: true } : { ok: false, error: d.error || `서버 오류 ${r.status}` };
      } catch (e) {
        res = { ok: false, error: String(e) };
      }
    }
    tellAdmin({ vendorItemId, ...res });
    reply(res);
  });
  return true; // 비동기 응답
});
