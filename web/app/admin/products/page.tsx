import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminShell } from "../AdminShell";
import { ProductsAdmin } from "./ProductsAdmin";

export const metadata: Metadata = { title: "상품 관리 (관리자)", robots: { index: false, follow: false } };

export default function AdminProductsPage() {
  return (
    <AdminShell>
      <Suspense>
        <ProductsAdmin />
      </Suspense>
    </AdminShell>
  );
}
