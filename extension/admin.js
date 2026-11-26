// 멍냥밥 관리자 화면(/admin/sizes/)에서 [쿠팡에서 열기]를 누르면 지금 화면은 그대로 두고 쿠팡 페이지를 뒤쪽 탭으로 연다.
// (웹페이지는 새 탭을 뒤로 열 수 없어서 확장 프로그램이 대신 연다. 열린 탭에서 content.js 가 값을 읽어 저장하고 탭을 닫는다)
document.addEventListener(
  "click",
  (e) => {
    const a = e.target.closest && e.target.closest('a[href*="coupang.com/vp/products/"][href*="#mnbap="]');
    if (!a || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    chrome.runtime.sendMessage({ type: "open-bg", url: a.href });
    a.textContent = "여는 중 ✓";
    a.style.opacity = "0.5";
  },
  true,
);
