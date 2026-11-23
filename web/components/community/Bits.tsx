"use client";

import { useState } from "react";
import { api, loginHref, REPORT_REASONS } from "@/lib/community";

/** 카카오 로그인 버튼 (카카오 디자인 가이드: 노란 바탕, 검은 말풍선 기호) */
export function KakaoButton({ label = "카카오로 시작하기", next, className = "" }: { label?: string; next?: string; className?: string }) {
  return (
    <a
      href={loginHref(next)}
      className={`flex items-center justify-center gap-2 rounded-2xl bg-[#FEE500] px-5 py-3.5 text-[15px] font-bold text-black/85 ${className}`}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
        <path fill="#000" d="M12 3.5c-5 0-9 3.1-9 7 0 2.5 1.7 4.7 4.2 6l-1 3.7c-.1.3.3.6.6.4l4.4-2.9c.3 0 .5.1.8.1 5 0 9-3.1 9-7s-4-7.3-9-7.3Z" />
      </svg>
      {label}
    </a>
  );
}

/** 로그인이 필요할 때 보여 주는 작은 안내 */
export function LoginNeeded({ what, next }: { what: string; next?: string }) {
  return (
    <div className="rounded-2xl bg-surface-2 p-4 text-center">
      <p className="text-sm text-muted">{what} 카카오 로그인이 필요해요. 닉네임만 공개되고 카카오 정보는 보이지 않아요.</p>
      <KakaoButton className="mx-auto mt-3 max-w-[280px]" next={next} label="카카오 로그인" />
    </div>
  );
}

/** 신고 버튼: 이유를 고르면 보낸다 */
export function ReportButton({ type, id, onDone }: { type: "review" | "post" | "comment"; id: number; onDone?: () => void }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  if (done) return <span className="text-xs text-muted">신고됨</span>;
  return (
    <span className="relative">
      <button type="button" onClick={() => setOpen(!open)} className="text-xs text-muted hover:text-ink">
        신고
      </button>
      {open && (
        <span className="absolute right-0 top-full z-20 mt-1 flex w-36 flex-col overflow-hidden rounded-xl bg-surface text-left text-sm shadow-lg ring-1 ring-line">
          {REPORT_REASONS.map((r) => (
            <button
              key={r}
              type="button"
              className="px-3 py-2 text-left hover:bg-surface-2"
              onClick={async () => {
                try {
                  await api("/api/reports", { method: "POST", body: { type, id, reason: r } });
                  setDone(true);
                  onDone?.();
                } catch (e) {
                  alert((e as Error).message);
                }
                setOpen(false);
              }}
            >
              {r}
            </button>
          ))}
        </span>
      )}
    </span>
  );
}

/** 하나만 고르는 칩 */
export function Pick<T extends string>({ value, options, onChange }: { value: T | null; options: [T, string, string?][]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(([k, label, tone]) => (
        <button
          key={k}
          type="button"
          onClick={() => onChange(k)}
          aria-pressed={value === k}
          className={`rounded-full px-4 py-2 text-sm font-bold ${value === k ? (tone ?? "bg-brand text-white") : "bg-surface-2 text-ink"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
