import type { Metadata } from "next";
import { topBrands } from "@/lib/data";
import { COLLECTIONS } from "@/lib/collections";
import { getBrands } from "@/lib/brands";
import { SearchClient } from "./SearchClient";

export const metadata: Metadata = { title: "상품 검색", robots: { index: false } };

export default function SearchPage() {
  return (
    <div className="min-h-full space-y-4 bg-surface px-5 py-6">
      <h1 className="text-[26px] font-black tracking-tight">상품 검색</h1>
      <SearchClient
        suggestions={topBrands(12)}
        brands={getBrands().map((b) => ({ name: b.name, href: `/brand/${b.slug}/`, count: b.products.length }))}
        shortcuts={[
          ...COLLECTIONS.map((c) => ({ label: c.title.replace(/ \(.+\)$/, ""), href: `/best/${c.slug}/` })),
          { label: "사료 급여량 계산기", href: "/tools/feeding/" },
        ]}
      />
    </div>
  );
}
