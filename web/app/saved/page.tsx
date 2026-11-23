import type { Metadata } from "next";
import { SavedClient } from "./SavedClient";

export const metadata: Metadata = { title: "찜한 상품", robots: { index: false } };

export default function SavedPage() {
  return (
    <div className="min-h-full space-y-4 px-4 py-5">
      <div>
        <h1 className="text-xl font-extrabold">찜한 상품</h1>
        <p className="text-sm text-muted">이 브라우저에 저장돼요. 쿠팡 가격 알림이 생기면 찜한 상품부터 알려 드릴게요.</p>
      </div>
      <SavedClient />
    </div>
  );
}
