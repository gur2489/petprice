import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { COLLECTIONS, MIN_INDEXABLE, collectionItems, getCollection } from "@/lib/collections";
import { getGuide } from "@/lib/guides";
import { ProductRow } from "@/components/ProductRow";
import { AllergyFilterList } from "@/components/AllergyFilter";

export const dynamicParams = false;

export function generateStaticParams() {
  return COLLECTIONS.map((c) => ({ slug: c.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = getCollection((await params).slug);
  if (!c) return {};
  const n = collectionItems(c).length;
  return {
    title: c.title,
    description: c.intro,
    alternates: { canonical: `/best/${c.slug}/` },
    // 상품이 너무 적은 순위는 검색에 내보내지 않는다 (상품이 늘면 자동으로 열린다)
    robots: n < MIN_INDEXABLE ? { index: false } : undefined,
  };
}

export default async function BestPage({ params }: Props) {
  const c = getCollection((await params).slug);
  if (!c) notFound();
  const items = collectionItems(c);
  const siblings = COLLECTIONS.filter((x) => x.species === c.species && x.slug !== c.slug);
  const other = COLLECTIONS.find((x) => x.species !== c.species && x.short === c.short);

  return (
    <div className="min-h-full pb-6">
      <header className="px-5 pb-4 pt-6">
        <Link href="/best/" className="-mx-1 inline-block px-1 py-1.5 text-[13px] font-semibold text-muted">
          조건별 순위 ›
        </Link>
        <h1 className="mt-1 text-[24px] leading-snug font-black tracking-tight">{c.title}</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-ink/80">{c.intro}</p>
        <p className="mt-2 text-xs text-muted">{items.length}개 · 수분 제외 기준 · 성분표로 정리한 참고 정보예요</p>
      </header>

      <div className="px-5">
        <details className="group rounded-2xl bg-surface-2 px-4 py-3 text-[13px] leading-relaxed">
          <summary className="cursor-pointer list-none font-extrabold [&::-webkit-details-marker]:hidden">
            이렇게 골랐어요 <span className="text-muted group-open:hidden">›</span>
          </summary>
          <p className="mt-1.5 text-muted">{c.how}</p>
        </details>
      </div>

      <div className="space-y-2 px-5 pt-3">
        {items.length ? (
          <AllergyFilterList
            items={items.map((p, i) => ({ id: p.id, allergens: p.allergens, node: <ProductRow p={p} rank={i + 1} highlight={c.metric(p)} /> }))}
          />
        ) : (
          <div className="rounded-2xl bg-surface-2 p-6 text-center text-sm text-muted">
            아직 이 조건에 맞는 사료가 없어요. 상품이 더 연결되면 순위가 채워져요.
            <div className="mt-4">
              <Link href={`/c/${c.category}/`} className="rounded-full bg-brand px-4 py-2 font-bold text-white">
                전체 사료 보기
              </Link>
            </div>
          </div>
        )}
      </div>

      <section className="px-5 pt-8">
        <h2 className="text-[17px] font-extrabold">다른 조건으로 보기</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {siblings.map((s) => (
            <Link key={s.slug} href={`/best/${s.slug}/`} className="rounded-full bg-surface-2 px-3.5 py-2 text-sm font-bold hover:bg-brand-soft hover:text-brand">
              {s.short}
            </Link>
          ))}
          {other && (
            <Link href={`/best/${other.slug}/`} className="rounded-full border border-line px-3.5 py-2 text-sm font-bold">
              {other.species === "dog" ? "강아지" : "고양이"} {other.short} ›
            </Link>
          )}
        </div>
      </section>

      <section className="px-5 pt-8">
        <h2 className="text-[17px] font-extrabold">같이 보면 좋은 가이드</h2>
        <ul className="mt-2 divide-y divide-line">
          {c.guides.map((slug) => {
            const g = getGuide(slug);
            return (
              g && (
                <li key={slug}>
                  <Link href={`/guide/${g.slug}/`} className="flex items-center gap-3 py-3">
                    <span className="min-w-0 flex-1">
                      <b className="block text-[15px]">{g.title}</b>
                      <span className="line-clamp-1 text-[13px] text-muted">{g.summary}</span>
                    </span>
                    <span className="text-muted" aria-hidden>
                      ›
                    </span>
                  </Link>
                </li>
              )
            );
          })}
          <li>
            <Link href="/tools/feeding/" className="flex items-center gap-3 py-3">
              <span className="min-w-0 flex-1">
                <b className="block text-[15px]">하루 급여량 계산기</b>
                <span className="line-clamp-1 text-[13px] text-muted">몸무게와 사료 칼로리로 하루에 몇 g 줄지 계산해요</span>
              </span>
              <span className="text-muted" aria-hidden>
                ›
              </span>
            </Link>
          </li>
        </ul>
      </section>
    </div>
  );
}
