"use client";

// 아이폰 "홈 화면에 추가" 도우미.
// 사파리는 웹사이트가 설치 창을 띄울 수 없다(애플이 막아 둠). 대신 버튼을 누르면
//  1) 공유 창을 바로 띄우고(Web Share API, 버튼을 누른 순간에만 가능)
//  2) 화면 위쪽에 "홈 화면에 추가"를 누르라는 안내를 띄운다.
// 웹사이트가 띄운 공유 창에 "홈 화면에 추가"가 없을 수도 있어서(사파리가 직접 띄운 공유 창에만 있다는 보고가 있음)
// 그때는 사파리 아래쪽 공유 버튼(⬆︎, 안 보이면 ⋯ → 공유)을 직접 누르도록 화살표로 가리킨다.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { track } from "@/lib/analytics";

/** 버튼 onClick 안에서 바로 불러야 한다 (await 뒤에 부르면 사파리가 공유 창을 막는다) */
export function openShareSheet() {
  track("ios_install_share", {});
  const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
  if (!nav.share) return false;
  nav.share({ title: "멍냥밥", url: `${location.origin}/` }).catch(() => {
    /* 닫거나 취소하면 아무것도 하지 않는다 */
  });
  return true;
}

export function IosInstallGuide({ onClose }: { onClose: () => void }) {
  const [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- 포털은 브라우저에서만
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-[70] bg-black/50" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="홈 화면에 추가" className="mx-3 mt-[max(12px,env(safe-area-inset-top))] rounded-3xl bg-surface p-5 shadow-2xl">
        <div className="flex items-start">
          <p className="text-[17px] font-black">홈 화면에 추가하기</p>
          <button onClick={onClose} aria-label="닫기" className="-mr-2 -mt-1 ml-auto flex h-9 w-9 items-center justify-center rounded-full text-lg">
            ✕
          </button>
        </div>
        <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-[14px] leading-relaxed">
          <li>
            아래에 열린 공유 창을 위로 올려 <b>홈 화면에 추가</b>를 누르세요.
          </li>
          <li>
            <b>&lsquo;웹 앱으로 열기&rsquo;</b>가 보이면 켠 채로 오른쪽 위 <b>추가</b>를 누르면 끝이에요.
          </li>
        </ol>
        <p className="mt-3 rounded-2xl bg-surface-2 p-3 text-[13px] leading-relaxed text-muted">
          공유 창에 <b className="text-ink">홈 화면에 추가</b>가 없으면, 창을 닫고 사파리 <b className="text-ink">아래쪽 공유 버튼 ⬆︎</b>을 직접 눌러 주세요. 공유 버튼이 안 보이면 주소창 옆{" "}
          <b className="text-ink">⋯</b> → <b className="text-ink">공유</b>에 있어요.
        </p>
        <button onClick={() => openShareSheet()} className="mt-3 w-full rounded-2xl bg-brand py-3 text-[15px] font-bold text-white">
          공유 창 다시 열기
        </button>
      </div>
      {/* 사파리 아래 도구 막대(공유 버튼·⋯ 메뉴) 쪽을 가리킨다 */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(10px+env(safe-area-inset-bottom))] flex flex-col items-center text-white">
        <span className="rounded-full bg-black/60 px-3 py-1 text-[12px] font-bold">사파리 아래쪽 공유 ⬆︎ 또는 ⋯</span>
        <svg viewBox="0 0 24 24" className="mt-1 h-9 w-9 animate-bounce" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M12 4v15M5 12l7 7 7-7" />
        </svg>
      </div>
    </div>,
    document.body,
  );
}

/** 알림 창·알림 관리 화면에서 쓰는 "홈 화면에 추가 도와주기" 버튼 */
export function IosInstallButton({ className = "" }: { className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          openShareSheet();
          setOpen(true);
        }}
        className={`w-full rounded-2xl bg-brand py-3 text-[15px] font-bold text-white ${className}`}
      >
        홈 화면에 추가하기
      </button>
      {open && <IosInstallGuide onClose={() => setOpen(false)} />}
    </>
  );
}
