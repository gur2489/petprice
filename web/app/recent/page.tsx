import type { Metadata } from "next";
import { RecentClient } from "./RecentClient";

export const metadata: Metadata = { title: "최근 본 상품", robots: { index: false } };

export default function RecentPage() {
  return (
    <div className="min-h-full space-y-4 px-5 py-6">
      <RecentClient />
    </div>
  );
}
