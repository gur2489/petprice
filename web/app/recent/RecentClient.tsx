"use client";

import Link from "next/link";
import { setRecent, useRecent } from "@/components/CompareButton";
import { MiniList } from "@/components/MiniList";

export function RecentClient() {
  const ids = useRecent();
  return (
    <>
      <div className="flex items-end justify-between gap-2">
        <div>
          <h1 className="text-[26px] font-black tracking-tight">최근 본 상품</h1>
          <p className="text-sm text-muted">최근 30개까지 이 브라우저에 저장돼요.</p>
        </div>
        {ids.length > 0 && (
          <button onClick={() => setRecent([])} className="shrink-0 rounded-full border border-line px-3 py-1.5 text-xs font-semibold">
            기록 지우기
          </button>
        )}
      </div>
      <MiniList
        ids={ids}
        empty={
          <div className="rounded-2xl bg-surface-2 p-6 text-center text-sm text-muted">
            아직 본 상품이 없어요.
            <div className="mt-4">
              <Link href="/c/dog-food/" className="rounded-full bg-brand px-4 py-2 font-bold text-white">
                사료 둘러보기
              </Link>
            </div>
          </div>
        }
      />
    </>
  );
}
