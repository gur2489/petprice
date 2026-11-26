import type { Metadata } from "next";
import { AdminShell } from "../AdminShell";
import { IngredientsAdmin } from "./IngredientsAdmin";

export const metadata: Metadata = { title: "성분 확인 (관리자)", robots: { index: false, follow: false } };

export default function AdminIngredientsPage() {
  return (
    <AdminShell>
      <IngredientsAdmin />
    </AdminShell>
  );
}
