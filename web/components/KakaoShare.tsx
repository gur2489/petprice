"use client";

import { useState } from "react";
import { track } from "@/lib/analytics";

/** 카카오 JavaScript 키 (공개 키). 저장소 변수 KAKAO_JS_KEY 를 넣으면 카카오톡 공유가 켜진다. */
const JS_KEY = process.env.NEXT_PUBLIC_KAKAO_JS_KEY || "";
const SDK = "https://t1.kakaocdn.net/kakao_js_sdk/2.7.4/kakao.min.js";
const SRI = "sha384-DKYJZ8NLiK8MN4/C5P2dtSmLQ4KwPaoqAfyA/DfmEc1VDxu4yyC7wy6K1Hs90nka";

type KakaoSdk = {
  isInitialized: () => boolean;
  init: (key: string) => void;
  Share: { sendDefault: (o: unknown) => void };
};

let loading: Promise<KakaoSdk> | null = null;
/** 누를 때만 카카오 SDK 를 불러온다 (첫 화면을 무겁게 하지 않게) */
function loadKakao(): Promise<KakaoSdk> {
  const w = window as unknown as { Kakao?: KakaoSdk };
  if (w.Kakao) return Promise.resolve(w.Kakao);
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SDK;
    s.integrity = SRI;
    s.crossOrigin = "anonymous";
    s.onload = () => (w.Kakao ? resolve(w.Kakao) : reject(new Error("kakao")));
    s.onerror = () => {
      loading = null;
      reject(new Error("kakao"));
    };
    document.head.appendChild(s);
  });
  return loading;
}

/**
 * 공유 버튼: 카카오톡 공유(키가 있을 때) + 링크 복사.
 * 카카오 키가 없거나 SDK 를 못 불러오면 휴대폰 공유 창 → 링크 복사 순서로 대신한다.
 */
export function ShareButtons({
  title,
  description,
  path,
  image,
  kind,
  className = "",
}: {
  title: string;
  description: string;
  /** 사이트 안 주소 (예: /p/abc/) */
  path: string;
  /** 공유 카드 이미지 주소 (사이트 안 주소) */
  image: string;
  kind: "product" | "vs" | "compare";
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const url = () => `${location.origin}${path}`;

  const fallback = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title, text: description, url: url() });
        return;
      }
    } catch {
      return; // 공유 창을 닫은 경우
    }
    copy();
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      prompt("이 주소를 복사해 공유하세요", url());
    }
    track("share", { content_type: kind, method: "copy" });
  };

  const kakao = async () => {
    track("share", { content_type: kind, method: "kakao" });
    if (!JS_KEY) return fallback();
    try {
      const K = await loadKakao();
      if (!K.isInitialized()) K.init(JS_KEY);
      const link = { mobileWebUrl: url(), webUrl: url() };
      K.Share.sendDefault({
        objectType: "feed",
        content: { title, description, imageUrl: `${location.origin}${image}`, imageWidth: 1200, imageHeight: 630, link },
        buttons: [{ title: kind === "product" ? "성분 보기" : "비교 보기", link }],
      });
    } catch {
      fallback();
    }
  };

  return (
    <div className={`flex gap-2 ${className}`}>
      <button type="button" onClick={kakao} className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#FEE500] text-[14px] font-extrabold text-black/85">
        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
          <path fill="currentColor" d="M12 3.5c-5 0-9 3.1-9 7 0 2.5 1.7 4.7 4.2 5.9l-.9 3.4c-.1.3.3.6.6.4l4-2.6c.4 0 .7.1 1.1.1 5 0 9-3.1 9-7s-4-7.2-9-7.2Z" />
        </svg>
        카카오톡 공유
      </button>
      <button type="button" onClick={copy} className="flex h-11 items-center justify-center rounded-2xl bg-surface-2 px-4 text-[14px] font-bold">
        {copied ? "✓ 복사됨" : "링크 복사"}
      </button>
    </div>
  );
}
