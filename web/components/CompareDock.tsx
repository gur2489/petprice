"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { sizedImage } from "@/lib/image";
import { COMPARE_MAX, useCompare } from "./CompareButton";
import { CompareBoard, SERIES, useCompareItems } from "./CompareBoard";

/** 하단 메뉴(휴대폰)와 상품 상세 구매 바의 높이. BottomNav, 상세 페이지와 맞춘다. */
const NAV_H = 60;
const DETAIL_CTA_H = 72;

/**
 * 비교함. 담은 상품이 있으면 화면 아래에 바가 뜨고, 누르면 비교표가 열린다.
 * 휴대폰은 화면 전체, PC는 가운데 창으로 연다.
 */
export function CompareDock() {
  const ids = useCompare();
  const path = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  const { items } = useCompareItems(ids);
  const show = ids.length > 0 && !path.startsWith("/compare");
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

  if (!show) return null;
  const cta = path.startsWith("/p/") ? DETAIL_CTA_H : 0;
  const vars = {
    "--dock-b": `calc(${NAV_H + cta + 8}px + env(safe-area-inset-bottom))`,
    "--dock-b-lg": `${cta + 16}px`,
  } as React.CSSProperties;

  return (
    <>
      {/* 바가 바닥글을 가리지 않게 자리를 비워 둔다 */}
      <div className="h-20" aria-hidden />
      <div style={vars} className={`fixed inset-x-0 bottom-(--dock-b) z-30 px-3 lg:bottom-(--dock-b-lg) ${open ? "hidden" : ""}`}>
        <button
          onClick={() => setOpen(true)}
          className="mx-auto flex w-full max-w-[736px] items-center gap-3 rounded-2xl bg-ink px-4 py-2.5 text-left text-bg shadow-[0_8px_24px_rgba(0,0,0,0.18)]"
        >
          <span className="text-sm font-extrabold">
            비교함 <span className="tabular text-brand">{ids.length}</span>
            <span className="opacity-60">/{COMPARE_MAX}</span>
          </span>
          <span className="flex -space-x-2">
            {items.map(({ id, row }, i) => (
              <span key={id} className="h-8 w-8 overflow-hidden rounded-full bg-white" style={{ boxShadow: `0 0 0 2px ${SERIES[i]}` }}>
                {row?.image && (
                  // eslint-disable-next-line @next/next/no-img-element -- 정적 사이트라 원본 썸네일을 그대로 쓴다
                  <img src={sizedImage(row.image, "xs")} alt="" referrerPolicy="no-referrer" className="h-full w-full object-contain" />
                )}
              </span>
            ))}
          </span>
          <span className="ml-auto rounded-full bg-brand px-3.5 py-1.5 text-sm font-bold text-white">
            {ids.length > 1 ? "성분 비교하기" : "하나 더 담아 주세요"}
          </span>
        </button>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-stretch justify-center bg-black/40 lg:items-center lg:p-8" onClick={() => setOpen(false)}>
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
              <button onClick={() => setOpen(false)} aria-label="닫기" className="ml-auto flex h-10 w-10 items-center justify-center rounded-full text-lg hover:bg-surface-2">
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
