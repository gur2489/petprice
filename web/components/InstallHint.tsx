"use client";

import { useEffect, useState } from "react";
import { LogoMark } from "./Logo";
import { track } from "@/lib/analytics";

const KEY = "petprice.installHint";
type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/**
 * 휴대폰에서 "홈 화면에 추가" 안내.
 * - 안드로이드(크롬 등): 브라우저가 설치 가능하다고 알려 주면 버튼 한 번으로 설치
 * - 아이폰 사파리: 설치 버튼이 없으므로 공유 → 홈 화면에 추가 방법을 보여 준다
 * 이미 앱으로 열었거나, 닫기를 누른 적이 있으면 보이지 않는다.
 */
export function InstallHint() {
  const [mode, setMode] = useState<"android" | "ios" | null>(null);
  const [prompt, setPrompt] = useState<PromptEvent | null>(null);

  useEffect(() => {
    try {
      if (localStorage.getItem(KEY)) return;
    } catch {
      return;
    }
    const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone;
    if (standalone || matchMedia("(min-width: 640px)").matches) return;
    const ua = navigator.userAgent;
    // 아이폰 사파리 (카카오톡·네이버 앱 안의 브라우저는 홈 화면 추가가 안 되므로 제외)
    if (/iPhone|iPad|iPod/.test(ua) && /Safari/.test(ua) && !/CriOS|FxiOS|KAKAOTALK|NAVER|Instagram|FBAN/.test(ua)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- 기기 확인은 브라우저에서 한 번만
      setMode("ios");
      return;
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as PromptEvent);
      setMode("android");
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (!mode) return null;
  const close = () => {
    try {
      localStorage.setItem(KEY, "1");
    } catch {
      /* 저장이 막혀 있으면 이번에만 닫는다 */
    }
    setMode(null);
  };

  return (
    <div className="relative flex items-center gap-3.5 rounded-3xl bg-brand-soft p-4">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand text-white">
        <LogoMark className="h-8 w-8" hole="var(--brand)" />
      </span>
      <div className="min-w-0 flex-1 pr-5">
        <p className="text-[15px] font-extrabold">앱처럼 홈 화면에 두기</p>
        {mode === "ios" ? (
          <p className="mt-0.5 text-[13px] leading-snug text-muted">
            아래 <b className="text-ink">공유 버튼</b>
            <ShareIcon />
            을 누르고 <b className="text-ink">홈 화면에 추가</b>를 고르세요.
          </p>
        ) : (
          <p className="mt-0.5 text-[13px] leading-snug text-muted">설치하면 주소창 없이 바로 열려요.</p>
        )}
      </div>
      {mode === "android" && prompt && (
        <button
          type="button"
          onClick={async () => {
            await prompt.prompt();
            const { outcome } = await prompt.userChoice;
            track("pwa_install", { outcome });
            close();
          }}
          className="shrink-0 rounded-full bg-brand px-4 py-2 text-sm font-extrabold text-white"
        >
          설치
        </button>
      )}
      <button type="button" onClick={close} aria-label="안내 닫기" className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full text-muted">
        ✕
      </button>
    </div>
  );
}

function ShareIcon() {
  return (
    <svg viewBox="0 0 20 20" className="mx-0.5 inline h-4 w-4 -translate-y-px text-sky" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-label="공유">
      <path d="M10 12.5V3M6.5 6.2 10 2.8l3.5 3.4M6 9H5a1.5 1.5 0 0 0-1.5 1.5v5A1.5 1.5 0 0 0 5 17h10a1.5 1.5 0 0 0 1.5-1.5v-5A1.5 1.5 0 0 0 15 9h-1" />
    </svg>
  );
}
