"use client";

import { EmptyState } from "@/components/ui";
import { CatCheese } from "@/components/CuteIcons";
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
          <EmptyState
            art={<CatCheese className="h-16 w-16" />}
            title="아직 둘러본 사료가 없어요"
            actions={[
              { href: "/c/dog-food/", label: "강아지 사료 보기" },
              { href: "/tools/feeding/", label: "급여량 계산기", primary: false },
            ]}
          >
            상품을 열어 보면 최근 30개까지 여기에 남아요.
          </EmptyState>
        }
      />
    </>
  );
}
