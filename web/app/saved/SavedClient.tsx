"use client";

import { EmptyState } from "@/components/ui";
import { DogSamoyed } from "@/components/CuteIcons";
import { useSaved } from "@/components/CompareButton";
import { MiniList } from "@/components/MiniList";
import { BulkAlertPanel } from "@/components/AlertPanels";

export function SavedClient() {
  const ids = useSaved();
  return (
    <div className="space-y-4">
    <BulkAlertPanel ids={ids} />
    <MiniList
      ids={ids}
      empty={
        <EmptyState
          art={<DogSamoyed className="h-16 w-16" />}
          title="아직 찜한 사료가 없어요"
          actions={[
            { href: "/ranking/", label: "랭킹에서 찾아보기" },
            { href: "/best/", label: "조건별 순위", primary: false },
          ]}
        >
          마음에 드는 사료의 <b className="text-ink">♡</b>를 누르면 여기에 모여요.
        </EmptyState>
      }
    />
    </div>
  );
}
