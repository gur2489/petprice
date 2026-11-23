import type { Metadata } from "next";
import { AdminClient } from "./AdminClient";

export const metadata: Metadata = { title: "신고 관리", robots: { index: false } };

export default function AdminPage() {
  return <AdminClient />;
}
