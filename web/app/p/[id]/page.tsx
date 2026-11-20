import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CATEGORIES, SELLERS, getProduct, getProducts, byPopularity } from "@/lib/data";
import { MIN_DAYS_FOR_VERDICT, VERDICT_LABEL } from "@/lib/stats";
import { shortDate, won } from "@/lib/format";
import { PriceChart } from "@/components/PriceChart";
import { ProductCard } from "@/components/ProductCard";
import { Thumb } from "@/components/Thumb";
import { VerdictBadge } from "@/components/Verdict";
import { coupangProductLink } from "@/lib/coupang";

export const dynamicParams = false;

export function generateStaticParams() {
  return getProducts().map((p) => ({ id: p.id }));
}

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = getProduct((await params).id);
  if (!p) return {};
  const unit = p.unit ? `, ${p.unit.label} ${won(p.unit.value)}` : "";
  return {
    title: `${p.name} 가격 변동·최저가`,
    description: `${p.name} 현재가 ${won(p.stats.current.price)}${unit}. 가격 변동 그래프와 지금 사도 되는 가격인지 확인하세요.`,
    alternates: { canonical: `/p/${p.id}/` },
  };
}

export default async function ProductPage({ params }: Props) {
  const p = getProduct((await params).id);
  if (!p) notFound();
  const s = p.stats;
  const cat = CATEGORIES[p.category];
  const seller = SELLERS[p.seller];
  const coupang = coupangProductLink(p.id);
  const related = getProducts()
    .filter((q) => q.id !== p.id && q.category === p.category && q.brand && q.brand === p.brand)
    .sort(byPopularity)
    .slice(0, 6);

  return (
    <article className="space-y-6">
      <nav className="text-sm text-muted">
        <Link href={`/c/${p.category}/`} className="hover:text-ink">
          {cat.name}
        </Link>
      </nav>

      <section className="grid gap-5 sm:grid-cols-[240px_1fr]">
        <Thumb brand={p.brand} title={p.title} size="lg" />
        <div className="space-y-4">
          <div>
            <div className="text-sm text-muted">{p.brand ?? "브랜드 미상"}</div>
            <h1 className="text-xl font-bold leading-snug">{p.name}</h1>
            {p.reviewCount ? (
              <div className="mt-1 text-sm text-muted">
                ★ {p.rating?.toFixed(1)} · 리뷰 {p.reviewCount.toLocaleString()}개 ({seller.name} 기준)
              </div>
            ) : null}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-line bg-surface p-4 flex flex-col items-center justify-center gap-2 text-center">
              <VerdictBadge verdict={s.verdict} />
              <p className="text-xs text-muted">
                {s.verdict === "collecting"
                  ? `가격 기록 ${s.days}일째. ${MIN_DAYS_FOR_VERDICT}일 이상 쌓이면 판정해요.`
                  : "최근 3개월 가격 범위 기준"}
              </p>
            </div>
            <div className="rounded-xl border border-line bg-surface p-4 tabular">
              <div className="text-xs text-muted">{shortDate(s.current.date)} 기준 · {seller.name}</div>
              <div className="mt-1 flex items-baseline gap-2">
                {p.discount > 0 && <span className="text-lg font-bold text-low">{p.discount}%</span>}
                <span className="text-2xl font-extrabold">
                  {won(s.current.price)}
                  {p.isOption && "~"}
                </span>
              </div>
              {p.isOption && (
                <div className="text-xs text-muted">여러 용량·맛 중 가장 싼 옵션 기준이에요.</div>
              )}
              {p.listPrice && p.listPrice > s.current.price && (
                <div className="text-sm text-muted line-through">{won(p.listPrice)}</div>
              )}
              {p.unit && (
                <div className="mt-2 text-sm">
                  {p.unit.label} <b>{won(p.unit.value)}</b>
                  <span className="text-muted"> (총 {p.grams! >= 1000 ? `${p.grams! / 1000}kg` : `${p.grams}g`})</span>
                </div>
              )}
              {s.current.soldOut && <div className="mt-2 text-sm font-semibold text-low">현재 품절</div>}
            </div>
          </div>

          {s.verdict !== "collecting" && s.position !== null && (
            <div className="rounded-xl border border-line bg-surface p-4">
              <div className="relative h-3 rounded-full" style={{ background: "linear-gradient(90deg, var(--low), var(--normal), var(--high))" }}>
                <div className="absolute -top-1 h-5 w-1 rounded bg-ink" style={{ left: `calc(${s.position * 100}% - 2px)` }} />
              </div>
              <div className="mt-2 flex justify-between text-xs text-muted tabular">
                <span>최저 {won(s.windowMin)}</span>
                <span>저점 기준 {won(s.lowLine)} · 고점 기준 {won(s.highLine)}</span>
                <span>최고 {won(s.windowMax)}</span>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="rounded-xl border border-line bg-surface p-4">
        <h2 className="font-bold mb-3">가격 변동 그래프</h2>
        <PriceChart points={p.history.map((h) => ({ date: h.date, price: h.price }))} />
        <p className="mt-2 text-xs text-muted">
          기록 시작 {shortDate(p.history[0].date)} · 역대 최저 {won(s.allTimeMin)} · 판정: {VERDICT_LABEL[s.verdict]}
        </p>
      </section>

      <section className="rounded-xl border border-line bg-surface p-4">
        <h2 className="font-bold mb-3">판매처별 가격</h2>
        <table className="w-full text-sm tabular">
          <tbody>
            <tr className="border-t border-line">
              <td className="py-2">{seller.name}</td>
              <td className="py-2 text-right font-semibold">{won(s.current.price)}</td>
              <td className="py-2 text-right">
                <a
                  href={seller.productUrl(p.sellerProductId)}
                  target="_blank"
                  rel="nofollow noopener noreferrer"
                  className="rounded-lg bg-accent px-3 py-1.5 text-white font-semibold"
                >
                  보러 가기
                </a>
              </td>
            </tr>
            {coupang && (
              <tr className="border-t border-line">
                <td className="py-2">쿠팡</td>
                <td className="py-2 text-right text-muted">쿠팡에서 확인</td>
                <td className="py-2 text-right">
                  <a
                    href={coupang}
                    target="_blank"
                    rel="sponsored nofollow noopener"
                    className="rounded-lg bg-[#e52528] px-3 py-1.5 text-white font-semibold"
                  >
                    쿠팡에서 보기
                  </a>
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-muted">
          {coupang
            ? "쿠팡 링크는 쿠팡 파트너스 링크입니다. 쿠팡 상품은 용량·구성이 다를 수 있으니 쿠팡에서 확인하세요. "
            : ""}
          다른 쇼핑몰 가격 비교는 준비 중이에요.
        </p>
      </section>

      <section className="rounded-xl border border-line bg-surface p-4">
        <h2 className="font-bold mb-1">성분 정보</h2>
        <p className="text-sm text-muted">조단백·조지방·칼로리 등 성분 비교는 준비 중이에요.</p>
      </section>

      {related.length > 0 && (
        <section>
          <h2 className="font-bold mb-3">{p.brand}의 다른 {cat.kind}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {related.map((q) => (
              <ProductCard key={q.id} p={q} />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
