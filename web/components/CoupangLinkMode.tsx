"use client";

// 쿠팡 링크 여는 방식 시험 (2026-12-02, 사용자 요청: 쿠팡 링크를 누르면 멍냥밥 화면은 그대로 두고 쿠팡 앱만 열고 싶다)
// 지금은 모든 쿠팡 링크가 새 창(target=_blank)으로 열린다. 아이폰에서는 새 탭(또는 앱 안 브라우저)에 쿠팡 웹이 뜨고 쿠팡 앱도 함께 열려
// 돌아오려면 X·뒤로가기를 눌러야 한다. 같은 창으로 열면 iOS 가 쿠팡 앱만 바로 열 수도 있지만, 아니면 지금 화면이 쿠팡으로 바뀌어 더 나빠질 수 있다.
// 그래서 모두에게 바꾸기 전에, 주소에 ?linkmode=same 을 붙여 연 기기에서만 같은 창으로 연다 (?linkmode=new 로 되돌림).
// 쿠팡 파트너스 링크 자체는 바꾸지 않는다 (바꾸면 수수료가 기록되지 않는다).
import { useEffect, useState } from "react";

const KEY = "petprice.linkmode";

export function CoupangLinkMode() {
  useEffect(() => {
    try {
      const q = new URLSearchParams(location.search).get("linkmode");
      if (q === "same") localStorage.setItem(KEY, "same");
      if (q === "new") localStorage.removeItem(KEY);
      if (localStorage.getItem(KEY) !== "same") return;
    } catch {
      return;
    }
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (a && /(^|\.)coupang\.com$/.test(a.hostname) && a.target === "_blank") a.removeAttribute("target");
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);
  return null;
}

/** 관리자 화면: 이 기기의 쿠팡 링크 여는 방식 바꾸기 (홈 화면 앱은 주소창이 없어 ?linkmode= 를 쓸 수 없다) */
export function CoupangLinkModeToggle() {
  const [same, setSame] = useState<boolean | null>(null);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- 브라우저 저장값
      setSame(localStorage.getItem(KEY) === "same");
    } catch {
      setSame(false);
    }
  }, []);
  if (same === null) return null;
  return (
    <div className="rounded-2xl bg-surface-2 p-4 text-sm">
      <p className="font-extrabold">쿠팡 링크 여는 방식 시험 (이 기기만)</p>
      <p className="mt-1 text-[13px] text-muted">지금: {same ? "같은 창으로 열기" : "새 창으로 열기 (기본)"}. 바꾼 뒤 상품 페이지에서 쿠팡 버튼을 눌러 보세요.</p>
      <button
        onClick={() => {
          try {
            if (same) localStorage.removeItem(KEY);
            else localStorage.setItem(KEY, "same");
          } catch {
            /* 저장이 막힌 브라우저 */
          }
          location.reload();
        }}
        className="mt-2 rounded-xl bg-ink px-4 py-2 text-[13px] font-bold text-bg"
      >
        {same ? "새 창으로 되돌리기" : "같은 창으로 열기로 바꾸기"}
      </button>
    </div>
  );
}
