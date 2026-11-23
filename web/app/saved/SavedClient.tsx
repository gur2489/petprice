"use client";

import Link from "next/link";
import { useSaved } from "@/components/CompareButton";
import { MiniList } from "@/components/MiniList";

export function SavedClient() {
  const ids = useSaved();
  return (
    <MiniList
      ids={ids}
      empty={
        <div className="rounded-2xl bg-surface-2 p-6 text-center text-sm text-muted">
          아직 찜한 상품이 없어요. 상품의 <b className="text-ink">♡</b>를 누르면 여기에 모여요.
          <div className="mt-4">
            <Link href="/ranking/" className="rounded-full bg-brand px-4 py-2 font-bold text-white">
              랭킹에서 찾아보기
            </Link>
          </div>
        </div>
      }
    />
  );
}
