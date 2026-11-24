"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { sizedImage } from "@/lib/image";
import { track } from "@/lib/analytics";
import { COMPARE_MAX, useCompare, useCompareNotice } from "./CompareButton";
import { CompareBoard, SERIES, useCompareItems } from "./CompareBoard";

/** 하단 메뉴(휴대폰)와 상품 상세 구매 바의 높이. BottomNav, 상세 페이지와 맞춘다. */
const NAV_H = 60;
const DETAIL_CTA_H = 72;

/** 상품을 고르지 않는 페이지: 비교함을 띄우지 않는다 */
const HIDE_ON = /^\/(compare|community|contact|terms|privacy|about)(\/|$)/;

// ---------- 접힘 상태 (이 브라우저에 기억) ----------
const MIN_KEY = "petprice.dockMin";
const minListeners = new Set<() => void>();
function readMin() {
  try {
    return localStorage.getItem(MIN_KEY) === "1";
  } catch {
    return false;
  }
}
function setMin(v: boolean) {
  try {
    if (v) localStorage.setItem(MIN_KEY, "1");
    else localStorage.removeItem(MIN_KEY);
  } catch {
    /* 저장이 막혀 있으면 이번 화면에서만 */
  }
  minListeners.forEach((f) => f());
}
function useMin() {
  return useSyncExternalStore(
    (cb) => {
      minListeners.add(cb);
      return () => minListeners.delete(cb);
    },
    readMin,
    () => false,
  );
}

/** 글자를 입력하는 중인지 (휴대폰 자판이 올라오면 바가 입력 칸을 가린다) */
function useTyping() {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const isField = (el: EventTarget | null) =>
      el instanceof HTMLElement &&
      (el.matches(
        "textarea, select, input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit])",
      ) ||
        el.isContentEditable);
    const onIn = (e: FocusEvent) => setTyping(isField(e.target));
    const onOut = () => setTyping(false);
    document.addEventListener("focusin", onIn);
    document.addEventListener("focusout", onOut);
    return () => {
      document.removeEventListener("focusin", onIn);
      document.removeEventListener("focusout", onOut);
    };
  }, []);
  return typing;
}

function Chevron({ up = false }: { up?: boolean }) {
  return (
    <svg
      viewBox="0 0 20 20"
      className={`h-4 w-4 ${up ? "rotate-180" : ""}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M5 8l5 5 5-5" />
    </svg>
  );
}

/**
 * 비교함. 담은 상품이 있으면 화면 아래에 바가 뜨고, 누르면 비교표가 열린다.
 * 휴대폰은 화면 전체, PC는 가운데 창으로 연다.
 */
export function CompareDock() {
  const ids = useCompare();
  const path = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  const { items } = useCompareItems(ids);
  const notice = useCompareNotice();
  const min = useMin();
  const typing = useTyping();
  const show = ids.length > 0 && !HIDE_ON.test(path);
  // 비교함을 다 비우면 창도 닫는다 (렌더 중 상태 정리)
  if (open && !show) setOpen(false);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const openSheet = () => {
    setOpen(true);
    track("compare_open", {
      item_count: ids.length,
      from: min ? "mini" : "bar",
    });
  };

  if (!show) return null;
  const cta = path.startsWith("/p/") ? DETAIL_CTA_H : 0;

  return (
    <>
      {/* 앱 화면 안에서 하단 메뉴(·구매 바) 바로 위에 붙는다 */}
      <div
        className={`pointer-events-none sticky z-30 px-3 pb-2 pt-1 ${open || typing ? "invisible" : ""}`}
        style={{
          bottom: `calc(${NAV_H + cta}px + env(safe-area-inset-bottom))`,
        }}
      >
        {notice && (
          <p
            key={`toast-${notice.at}`}
            role="status"
            className="animate-toast pointer-events-none mb-2 rounded-xl bg-brand px-3.5 py-2 text-center text-[13px] font-bold text-white shadow-lg"
          >
            {notice.replaced
              ? `최대 ${COMPARE_MAX}개라 가장 먼저 담은 상품을 빼고 담았어요`
              : notice.count < 2
                ? "비교함에 담았어요 · 하나 더 담으면 나란히 비교돼요"
                : `비교함에 담았어요 (${notice.count}/${COMPARE_MAX}) · 아래 버튼으로 비교해 보세요`}
          </p>
        )}
        {min ? (
          // 접힌 모양: 오른쪽 아래 작은 알약. 누르면 바로 비교표, ⌃ 는 다시 펼치기
          <div
            key={`mini-${notice?.at ?? 0}`}
            className="animate-pop pointer-events-auto ml-auto flex w-fit items-center rounded-full bg-ink text-bg shadow-[0_8px_24px_rgba(0,0,0,0.18)]"
          >
            <button
              onClick={openSheet}
              className="flex h-11 items-center gap-1.5 pl-4 pr-2 text-sm font-extrabold"
            >
              성분 비교 <span className="tabular text-brand">{ids.length}</span>
            </button>
            <button
              onClick={() => setMin(false)}
              aria-label="비교함 펼치기"
              className="flex h-11 w-10 items-center justify-center rounded-r-full opacity-70 hover:opacity-100"
            >
              <Chevron up />
            </button>
          </div>
        ) : (
          <div
            key={`bar-${notice?.at ?? 0}`}
            className="animate-pop pointer-events-auto flex w-full items-center rounded-2xl bg-ink text-bg shadow-[0_8px_24px_rgba(0,0,0,0.18)]"
          >
            <button
              onClick={() => setMin(true)}
              aria-label="비교함 접기"
              className="flex h-[52px] w-10 shrink-0 items-center justify-center rounded-l-2xl opacity-70 hover:opacity-100"
            >
              <Chevron />
            </button>
            <button
              onClick={openSheet}
              className="flex min-w-0 flex-1 items-center gap-3 py-2.5 pr-4 text-left"
            >
              <span className="shrink-0 text-sm font-extrabold">
                비교함 <span className="tabular text-brand">{ids.length}</span>
                <span className="opacity-60">/{COMPARE_MAX}</span>
              </span>
              <span className="flex -space-x-2">
                {items.map(({ id, row }, i) => (
                  <span
                    key={id}
                    className="h-8 w-8 overflow-hidden rounded-full bg-white"
                    style={{ boxShadow: `0 0 0 2px ${SERIES[i]}` }}
                  >
                    {row?.image && (
                      // eslint-disable-next-line @next/next/no-img-element -- 정적 사이트라 원본 썸네일을 그대로 쓴다
                      <img
                        src={sizedImage(row.image, "xs")}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-contain"
                      />
                    )}
                  </span>
                ))}
              </span>
              <span className="ml-auto shrink-0 rounded-full bg-brand px-3.5 py-1.5 text-sm font-bold text-white">
                {ids.length > 1 ? "성분 비교하기" : "하나 더 담아 주세요"}
              </span>
            </button>
          </div>
        )}
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-stretch justify-center bg-black/40 lg:items-center lg:p-8"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="성분 비교"
            onClick={(e) => e.stopPropagation()}
            className="flex w-full flex-col bg-surface lg:max-h-[88vh] lg:max-w-[720px] lg:rounded-3xl lg:shadow-2xl"
          >
            <div className="flex h-14 shrink-0 items-center border-b border-line px-5">
              <h2 className="text-[17px] font-extrabold">성분 비교</h2>
              <span className="ml-2 text-xs text-muted">수분 제외 기준</span>
              <button
                onClick={() => setOpen(false)}
                aria-label="닫기"
                className="ml-auto flex h-10 w-10 items-center justify-center rounded-full text-lg hover:bg-surface-2"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] lg:px-6">
              <CompareBoard variant="sheet" />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
