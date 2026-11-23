"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { sizedImage } from "@/lib/image";
import { COMPARE_MAX, useCompare } from "./CompareButton";
import { CompareBoard, useCompareItems } from "./CompareBoard";

/** 하단 메뉴 높이와 상품 상세의 구매 바 높이 (BottomNav, 상세 페이지와 맞춘다) */
const NAV_H = 60;
const DETAIL_CTA_H = 72;

/** PC: 오른쪽에 고정된 비교 칸. /compare/ 페이지에서는 본문과 겹치므로 숨긴다. */
export function ComparePanel() {
  const path = usePathname() ?? "/";
  if (path.startsWith("/compare")) return null;
  return (
    <aside className="sticky top-[97px] hidden max-h-[calc(100vh-97px)] w-[400px] shrink-0 overflow-y-auto border-l border-line bg-surface p-4 lg:block">
      <CompareBoard variant="panel" />
    </aside>
  );
}

/** 휴대폰: 담은 상품이 있으면 아래에 "비교함" 바가 뜨고, 누르면 비교표가 화면 전체로 올라온다. */
export function CompareDock() {
  const ids = useCompare();
  const path = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  const { items } = useCompareItems(ids);
  const show = ids.length > 0 && !path.startsWith("/compare");
  // 비교함을 다 비우면 시트도 닫는다 (렌더 중 상태 정리)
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
  const bottom = NAV_H + (path.startsWith("/p/") ? DETAIL_CTA_H : 0);

  return (
    <>
      {/* 바가 본문 끝(바닥글)을 가리지 않게 자리를 비워 둔다 */}
      <div className="h-16 lg:hidden" aria-hidden />
      <button
        onClick={() => setOpen(true)}
        className="fixed inset-x-3 z-30 flex items-center gap-3 rounded-2xl bg-ink px-4 py-2.5 text-left text-bg shadow-lg lg:hidden"
        style={{ bottom: `calc(${bottom + 8}px + env(safe-area-inset-bottom))` }}
      >
        <span className="text-sm font-extrabold">
          ⇄ 비교함 <span className="tabular text-brand">{ids.length}</span>/{COMPARE_MAX}
        </span>
        <span className="flex -space-x-2">
          {items.map(({ id, row }) => (
            <span key={id} className="h-8 w-8 overflow-hidden rounded-full bg-white ring-2 ring-ink">
              {row?.image && (
                // eslint-disable-next-line @next/next/no-img-element -- 정적 사이트라 원본 썸네일을 그대로 쓴다
                <img src={sizedImage(row.image, "xs")} alt="" referrerPolicy="no-referrer" className="h-full w-full object-contain" />
              )}
            </span>
          ))}
        </span>
        <span className="ml-auto text-sm font-bold">{ids.length > 1 ? "비교하기 ▲" : "하나 더 담기"}</span>
      </button>

      {open && (
        <div role="dialog" aria-modal="true" aria-label="성분 비교" className="fixed inset-0 z-50 flex flex-col bg-surface lg:hidden">
          <div className="flex h-14 shrink-0 items-center border-b border-line px-4">
            <h2 className="text-[17px] font-extrabold">
              <span className="text-accent">⇄</span> 성분 비교
            </h2>
            <button onClick={() => setOpen(false)} aria-label="닫기" className="ml-auto flex h-10 w-10 items-center justify-center rounded-full text-lg hover:bg-surface-2">
              ✕
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-3 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <CompareBoard variant="sheet" />
          </div>
        </div>
      )}
    </>
  );
}
