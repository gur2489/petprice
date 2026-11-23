import type { Metadata } from "next";
import Link from "next/link";
import { SavedClient } from "./SavedClient";

export const metadata: Metadata = { title: "찜한 상품", robots: { index: false } };

export default function SavedPage() {
  return (
    <div className="min-h-full space-y-4 px-5 py-6">
      <div>
        <div className="flex items-baseline justify-between gap-2">
          <h1 className="text-[26px] font-black tracking-tight">찜한 상품</h1>
          <Link href="/recent/" className="shrink-0 py-2 text-sm font-bold text-muted hover:text-ink">
            최근 본 상품 ›
          </Link>
        </div>
        <p className="text-sm text-muted">이 브라우저에 저장돼요. 쿠팡 가격 알림이 생기면 찜한 상품부터 알려 드릴게요.</p>
      </div>
      <SavedClient />
    </div>
  );
}
