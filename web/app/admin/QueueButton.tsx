"use client";

import { NEED, older } from "./ExtStatus";

/**
 * [다음 20개 줄 세우기]: 목록에서 아직 열지 않은 [쿠팡에서 열기] 링크를 위에서부터 20개 눌러 확장 프로그램 줄에 넣는다.
 * 확장 프로그램이 8~15초 간격으로 하나씩 천천히 연다 (쿠팡 차단 방지).
 * 확장 프로그램이 꺼져 있거나 이전 버전이면 브라우저가 새 탭 20개를 한꺼번에 열 수 있으므로 누르지 못하게 한다.
 */
export function QueueButton({ count = 20 }: { count?: number }) {
  const run = () => {
    const ver = document.documentElement.getAttribute("data-mnbap-ext");
    if (!ver || older(ver, NEED)) {
      alert(`멍냥밥 확장 프로그램 ${NEED} 이상이 이 화면에서 켜져 있어야 해요. 확장 프로그램을 새로고침(↻)한 뒤 이 화면도 새로고침해 주세요.`);
      return;
    }
    const links = [...document.querySelectorAll<HTMLAnchorElement>("a[data-open-id]")].filter((a) => !a.dataset.queued && !a.closest("li")?.classList.contains("opacity-50"));
    for (const a of links.slice(0, count)) {
      a.dataset.queued = "1";
      a.click(); // 확장 프로그램(admin.js)이 가로채 줄에 넣는다
    }
  };
  return (
    <button type="button" onClick={run} className="mt-3 w-full rounded-xl bg-ink py-3 text-sm font-extrabold text-bg">
      다음 {count}개 줄 세우기 (천천히 자동으로 열려요)
    </button>
  );
}
