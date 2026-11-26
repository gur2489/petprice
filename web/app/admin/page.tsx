import type { Metadata } from "next";
import { AdminShell } from "./AdminShell";
import { AdminHome } from "./AdminHome";

export const metadata: Metadata = { title: "관리자", robots: { index: false, follow: false } };

export default function AdminPage() {
  return (
    <AdminShell>
      <AdminHome />
    </AdminShell>
  );
}
