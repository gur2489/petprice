import type { Metadata } from "next";
import { AlertsManager } from "@/components/AlertPanels";

export const metadata: Metadata = { title: "가격 알림", robots: { index: false } };

export default function AlertsPage() {
  return (
    <div className="min-h-full space-y-4 px-5 py-6">
      <div>
        <h1 className="text-[26px] font-black tracking-tight">가격 알림</h1>
        <p className="text-sm text-muted">신청한 상품이 싸지면 이 기기로 알려 드려요.</p>
      </div>
      <AlertsManager />
    </div>
  );
}
