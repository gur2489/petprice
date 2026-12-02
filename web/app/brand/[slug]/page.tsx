import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CATEGORIES } from "@/lib/data";
import { brandSlug, getBrand, getBrands } from "@/lib/brands";
import { shortName, vsPairs, vsSlug } from "@/lib/similar";
import { ProductList, ProductRow } from "@/components/ProductRow";
import { MoreItems } from "@/components/MoreItems";

/** 분류마다 처음 보여 줄 상품 수 (나머지는 "더 보기") */
const FIRST = 5;

export const dynamicParams = false;

export function generateStaticParams() {
  return getBrands().map((b) => ({ slug: b.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const b = getBrand(decodeURIComponent((await params).slug));
  if (!b) return {};
  return {
    title: `${b.name} 사료 성분 비교`,
    description: `${b.name} 사료 ${b.formulas}종의 단백질·지방·탄수화물(수분 제외)과 원료를 한눈에 비교하세요.${b.avg.protein ? ` 평균 단백질 ${b.avg.protein}%.` : ""}`,
    alternates: { canonical: `/brand/${b.slug}/` },
    robots: b.products.length < 2 ? { index: false } : undefined,
  };
}

function Stat({ label, value, tone = "" }: { label: string; value: string; tone?: string }) {
  return (
    <div className={`rounded-2xl px-3 py-3 text-center ${tone || "bg-surface-2"}`}>
      <p className="text-[11px] font-bold text-muted">{label}</p>
      <p className="mt-0.5 text-[19px] font-black tabular">{value}</p>
    </div>
  );
}

export default async function BrandPage({ params }: Props) {
  const b = getBrand(decodeURIComponent((await params).slug));
  if (!b) notFound();
  const pct = (v: number | null) => (v === null ? "-" : `${v}%`);
  const vs = vsPairs().filter(([x, y]) => brandSlug(x.brand ?? "") === b.slug || brandSlug(y.brand ?? "") === b.slug).slice(0, 6);
  const others = getBrands().filter((x) => x.slug !== b.slug).slice(0, 12);

  return (
    <div className="min-h-full pb-6">
      <header className="px-5 pb-2 pt-6">
        <Link href="/brand/" className="-mx-1 inline-block px-1 py-1.5 text-[13px] font-semibold text-muted">
          브랜드 ›
        </Link>
        <h1 className="mt-1 text-[26px] font-black tracking-tight">{b.name} 사료 성분 비교</h1>
        <p className="mt-1 text-sm text-muted">
          {b.categories.map((k) => CATEGORIES[k].name).join(" · ")} · 상품 {b.products.length}개
          {b.origins.length > 0 && ` · 원산지 ${b.origins.join(", ")}`}
        </p>
      </header>

      {b.formulas > 0 && (
        <section className="px-5 pt-4">
          <h2 className="text-[15px] font-extrabold">
            {b.name} 사료 평균 <span className="text-xs font-semibold text-muted">(수분 제외, 제품 {b.formulas}종)</span>
          </h2>
          <div className="mt-2 grid grid-cols-4 gap-2">
            <Stat label="단백질" value={pct(b.avg.protein)} tone="bg-brand-soft" />
            <Stat label="지방" value={pct(b.avg.fat)} />
            <Stat label="탄수화물" value={pct(b.avg.carbs)} />
            <Stat label="그레인프리" value={`${b.grainFree}종`} tone="bg-mint-soft" />
          </div>
        </section>
      )}

      {b.categories.map((k) => {
        const list = b.products.filter((p) => p.category === k);
        return (
          <section key={k} className="scroll-mt-28 px-5 pt-7">
            <h2 className="text-[19px] font-extrabold">
              {b.name} {CATEGORIES[k].name} <span className="text-sm font-semibold text-muted">{list.length}개</span>
            </h2>
            <ProductList products={list.slice(0, FIRST)} />
            {list.length > FIRST && (
              <MoreItems items={list.slice(FIRST).map((p) => ({ key: p.id, node: <ProductRow p={p} /> }))} />
            )}
          </section>
        );
      })}

      {vs.length > 0 && (
        <section className="px-5 pt-6">
          <h2 className="text-[17px] font-extrabold">{b.name} 사료 1:1 비교</h2>
          <ul className="mt-2 space-y-2">
            {vs.map(([x, y]) => (
              <li key={vsSlug(x, y)}>
                <Link href={`/vs/${vsSlug(x, y)}/`} className="flex items-center gap-2 rounded-2xl bg-surface-2 px-4 py-3 text-[14px]">
                  <span className="min-w-0 flex-1">
                    <b>
                      {x.brand} {shortName(x)}
                    </b>{" "}
                    <span className="font-black text-brand">vs</span>{" "}
                    <b>
                      {y.brand} {shortName(y)}
                    </b>
                  </span>
                  <span className="text-muted" aria-hidden>
                    ›
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {others.length > 0 && (
        <section className="px-5 pt-8">
          <h2 className="text-[17px] font-extrabold">다른 브랜드</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {others.map((o) => (
              <Link key={o.slug} href={`/brand/${o.slug}/`} className="rounded-full bg-surface-2 px-3.5 py-2 text-sm font-bold">
                {o.name} <span className="font-semibold text-muted">{o.products.length}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
