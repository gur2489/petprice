"use client";

import { useEffect, useState } from "react";
import { LogoMark } from "./Logo";
import { track } from "@/lib/analytics";
import { IosInstallGuide, openShareSheet } from "./IosInstallGuide";

const KEY = "petprice.installHint";
type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/**
 * 휴대폰에서 "홈 화면에 추가" 안내.
 * - 안드로이드(크롬 등): 영역 아무 데나 누르면 브라우저 설치 창이 바로 뜬다
 * - 아이폰 사파리: 웹사이트가 설치 창을 띄울 수 없어서(애플 제한), 누르면 공유 창을 바로 열고 "홈 화면에 추가" 안내를 띄운다
 * 이미 앱으로 열었거나, 닫기를 누른 적이 있으면 보이지 않는다.
 */
export function InstallHint() {
  const [mode, setMode] = useState<"android" | "ios" | null>(null);
  const [prompt, setPrompt] = useState<PromptEvent | null>(null);
  const [guide, setGuide] = useState(false);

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

  const install = async () => {
    if (mode === "ios") {
      // 공유 창은 누른 순간에 열어야 한다 (await 뒤에 열면 사파리가 막는다)
      openShareSheet();
      setGuide(true);
      return;
    }
    if (!prompt) return;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    track("pwa_install", { outcome });
    if (outcome === "accepted") close();
  };

  return (
    <div className="relative">
      <button type="button" onClick={install} className="flex w-full items-center gap-3.5 rounded-3xl bg-brand-soft p-4 text-left">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand text-white">
          <LogoMark className="h-8 w-8" hole="var(--brand)" />
        </span>
        <span className="min-w-0 flex-1 pr-5">
          <span className="block text-[15px] font-extrabold">앱처럼 홈 화면에 두기</span>
          <span className="mt-0.5 block text-[13px] leading-snug text-muted">
            {mode === "ios" ? "누르면 홈 화면에 추가하는 창을 열어 드려요." : "누르면 바로 설치돼요. 주소창 없이 앱처럼 열려요."}
          </span>
        </span>
        <span className="shrink-0 rounded-full bg-brand px-4 py-2 text-sm font-extrabold text-white">{mode === "ios" ? "추가" : "설치"}</span>
      </button>
      <button type="button" onClick={close} aria-label="안내 닫기" className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full text-[13px] text-muted">
        ✕
      </button>
      {guide && <IosInstallGuide onClose={() => setGuide(false)} />}
    </div>
  );
}

