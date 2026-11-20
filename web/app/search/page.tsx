import type { Metadata } from "next";
import { SearchClient } from "./SearchClient";

export const metadata: Metadata = { title: "상품 검색", robots: { index: false } };

export default function SearchPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">상품 검색</h1>
      <SearchClient />
    </div>
  );
}
