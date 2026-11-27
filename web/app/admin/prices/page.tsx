import type { Metadata } from "next";
import { PricesClient } from "./PricesClient";
import { AdminShell } from "../AdminShell";

export const metadata: Metadata = {
  title: "가격 확인 (관리자)",
  robots: { index: false, follow: false },
};

export default function PricesPage() {
  return (
    <AdminShell>
      <PricesClient />
    </AdminShell>
  );
}
