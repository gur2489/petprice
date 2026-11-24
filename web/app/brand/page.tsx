import type { Metadata } from "next";
import Link from "next/link";
import { getBrands } from "@/lib/brands";
import { CATEGORIES } from "@/lib/data";

export const metadata: Metadata = {
  title: "브랜드별 사료 성분",
  description: "오리젠, 로얄캐닌, 아카나, 힐스 등 브랜드별 강아지·고양이 사료의 평균 단백질·지방·탄수화물을 비교하세요.",
  alternates: { canonical: "/brand/" },
};

export default function BrandIndex() {
  const brands = getBrands();
  return (
    <div className="min-h-full px-5 py-6">
      <h1 className="text-[26px] font-black tracking-tight">브랜드별 사료 성분</h1>
      <p className="mt-1 text-sm text-muted">브랜드를 고르면 그 브랜드 사료들의 평균 성분과 전체 목록을 보여 드려요.</p>
      {brands.length ? (
        <ul className="mt-5 divide-y divide-line">
          {brands.map((b) => (
            <li key={b.slug}>
              <Link href={`/brand/${b.slug}/`} className="flex items-center gap-3 py-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-lg font-black text-brand">{b.name.slice(0, 1)}</span>
                <span className="min-w-0 flex-1">
                  <b className="block text-[16px]">{b.name}</b>
                  <span className="block text-[13px] text-muted">
                    {b.categories.map((k) => CATEGORIES[k].name).join(" · ")} · {b.products.length}개
                  </span>
                </span>
                {b.avg.protein !== null && (
                  <span className="shrink-0 text-right">
                    <span className="block text-[11px] text-muted">평균 단백질</span>
                    <b className="tabular text-brand">{b.avg.protein}%</b>
                  </span>
                )}
                <span className="text-muted" aria-hidden>
                  ›
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-6 rounded-2xl bg-surface-2 p-6 text-center text-sm text-muted">브랜드 정보를 준비하고 있어요.</p>
      )}
    </div>
  );
}
