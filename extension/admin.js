// 멍냥밥 관리자 화면에서 확장 프로그램이 돕는 일
// 1) 용량 확인·가격 확인 목록의 [쿠팡에서 열기]: 지금 화면은 그대로 두고 쿠팡 페이지를 뒤쪽 탭으로 연다.
//    (웹페이지는 새 탭을 뒤로 열 수 없어서 확장 프로그램이 대신 연다. 열린 탭에서 content.js 가 값을 읽어 저장하고 탭을 닫는다)
// 2) 상품 추가 목록의 [쿠팡에서 찾기]: 어떤 후보를 찾으러 가는지(브랜드·분류·어바웃펫 제품 번호) 기억해 둔다.
//    쿠팡에서 맞는 상품을 열고 확장 프로그램 창의 [멍냥밥에 추가]를 누르면 그 정보가 함께 채워진다.
// 관리자 화면이 확장 프로그램이 켜져 있는지·버전이 맞는지 알 수 있게 표시해 둔다
document.documentElement.setAttribute("data-mnbap-ext", chrome.runtime.getManifest().version);

document.addEventListener(
  "click",
  (e) => {
    if (e.button !== 0) return;
    const add = e.target.closest && e.target.closest("a[data-mnbap-add]");
    if (add) {
      try {
        chrome.storage.local.set({ pendingAdd: { ...JSON.parse(add.dataset.mnbapAdd), at: Date.now() } });
      } catch {
        // 정보가 깨져 있으면 기억하지 않는다
      }
      return; // 쿠팡 검색 화면은 평소처럼 새 탭으로 연다
    }
    const a = e.target.closest && e.target.closest('a[href*="coupang.com/vp/products/"][href*="#mnbap"]');
    if (!a) return;
    e.preventDefault();
    e.stopPropagation();
    try {
      chrome.runtime.sendMessage({ type: "open-bg", url: a.href });
    } catch {
      // 확장 프로그램을 새로 고친 뒤 이 화면을 새로 고치지 않으면 연결이 끊겨 있다
      alert("멍냥밥 확장 프로그램이 업데이트됐어요. 이 화면을 새로고침(F5)한 뒤 다시 눌러 주세요.");
      return;
    }
    a.textContent = "여는 중 ✓";
    a.style.opacity = "0.5";
  },
  true,
);

// 대기 중인 쿠팡 탭 수와 차단 안내 (화면 아래쪽에 작게)
function showQueue(waiting, pausedUntil) {
  let chip = document.getElementById("mnbap-queue");
  if (!chip) {
    chip = document.createElement("div");
    chip.id = "mnbap-queue";
    chip.style.cssText = "position:fixed;z-index:2147483647;left:16px;bottom:16px;max-width:340px;padding:10px 14px;border-radius:12px;font:600 13px/1.45 sans-serif;color:#fff;box-shadow:0 4px 16px rgba(0,0,0,.2)";
    document.body.appendChild(chip);
  }
  if (pausedUntil && pausedUntil > Date.now()) {
    const t = new Date(pausedUntil);
    chip.style.background = "#e5483d";
    chip.textContent = `쿠팡이 접속을 잠시 막았어요. ${t.getHours()}:${String(t.getMinutes()).padStart(2, "0")}까지 쿠팡 링크를 열지 않아요. 열려 있는 쿠팡 탭은 닫아 주세요.`;
    chip.style.display = "block";
  } else if (waiting > 0) {
    chip.style.background = "#2b2320";
    chip.textContent = `쿠팡 탭 ${waiting}개 대기 중 · 4초에 하나씩 열어요 (쿠팡 차단 방지)`;
    chip.style.display = "block";
  } else chip.style.display = "none";
}

// 저장 결과 받기: 성공하면 화면 목록을 새로 고치고, 실패하면 그 상품 버튼에 이유를 남긴다
chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.type === "queue") {
    showQueue(msg.waiting, msg.pausedUntil);
    return;
  }
  if (msg?.type !== "size-result" || !msg.vendorItemId) return;
  const a = document.querySelector(`a[href*="vendorItemId=${msg.vendorItemId}"][href*="#mnbap"]`);
  if (msg.ok) {
    // 관리자 화면은 창이 다시 활성화될 때 목록을 새로 받는다. 그 신호를 보내 '저장됨'으로 옮긴다
    window.dispatchEvent(new Event("focus"));
  } else if (a) {
    a.textContent = "실패 ✗";
    a.title = msg.error || "";
    a.style.opacity = "1";
    a.style.background = "#8a817c";
    const box = a.parentElement;
    let note = box && box.querySelector(".mnbap-why");
    if (box && !note) {
      note = document.createElement("p");
      note.className = "mnbap-why";
      note.style.cssText = "flex-basis:100%;margin:4px 0 0;font-size:12px;line-height:1.4;color:#c0392b";
      box.style.flexWrap = "wrap";
      box.appendChild(note);
    }
    if (note) note.textContent = msg.error || "실패";
  }
});
