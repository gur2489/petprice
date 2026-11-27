import type { Metadata } from "next";
import { AddsClient } from "./AddsClient";
import { AdminShell } from "../AdminShell";

export const metadata: Metadata = {
  title: "상품 추가 (관리자)",
  robots: { index: false, follow: false },
};

export default function AddsPage() {
  return (
    <AdminShell>
      <AddsClient />
    </AdminShell>
  );
}
