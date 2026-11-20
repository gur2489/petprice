import type { Metadata } from "next";
import { topBrands } from "@/lib/data";
import { SearchClient } from "./SearchClient";

export const metadata: Metadata = { title: "상품 검색", robots: { index: false } };

export default function SearchPage() {
  return (
    <div className="min-h-full space-y-4 bg-surface px-4 py-5">
      <h1 className="text-xl font-extrabold">상품 검색</h1>
      <SearchClient suggestions={topBrands(12)} />
    </div>
  );
}
