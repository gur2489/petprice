import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CATEGORIES, SELLERS, getProduct, getProducts, byPopularity } from "@/lib/data";
import { MIN_DAYS_FOR_VERDICT } from "@/lib/stats";
import { shortDate, won } from "@/lib/format";
import { coupangProductLink } from "@/lib/coupang";
import { PriceChart } from "@/components/PriceChart";
import { ProductRail } from "@/components/ProductCard";
import { Thumb } from "@/components/Thumb";
import { VerdictCard } from "@/components/Verdict";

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
    openGraph: p.image ? { images: [p.image] } : undefined,
  };
}

function Card({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <section className="bg-surface px-4 py-5">
      {title && <h2 className="mb-3 text-[17px] font-extrabold">{title}</h2>}
      {children}
    </section>
  );
}

export default async function ProductPage({ params }: Props) {
  const p = getProduct((await params).id);
  if (!p) notFound();
  const s = p.stats;
  const cat = CATEGORIES[p.category];
  const seller = SELLERS[p.seller];
  const sellerUrl = seller.productUrl(p.sellerProductId);
  const coupang = coupangProductLink(p.id);
  const related = getProducts()
    .filter((q) => q.id !== p.id && q.category === p.category && q.brand && q.brand === p.brand && !q.stats.current.soldOut)
    .sort(byPopularity)
    .slice(0, 10);

  const verdictNote =
    s.verdict === "collecting"
      ? `기록 ${s.days}일째 · ${MIN_DAYS_FOR_VERDICT}일 이상 쌓이면 판정해요`
      : "최근 3개월 가격 범위 대비";

  return (
    <article className="space-y-2 pb-4">
      <div className="bg-surface">
        <div className="relative">
          <Thumb image={p.image} alt={p.name} brand={p.brand} category={p.category} size="lg" />
          {s.current.soldOut && (
            <span className="absolute left-4 top-4 rounded-full bg-black/70 px-3 py-1 text-sm font-bold text-white">
              품절
            </span>
          )}
        </div>
        <div className="space-y-3 px-4 py-5">
          <Link href={`/c/${p.category}/`} className="text-sm text-muted">
            {cat.name} ›
          </Link>
          <div>
            <p className="text-sm font-bold">{p.brand ?? "브랜드 미상"}</p>
            <h1 className="mt-0.5 text-xl font-bold leading-snug">{p.name}</h1>
            {p.reviewCount ? (
              <p className="mt-1 text-sm text-muted tabular">
                <span className="text-star">★</span> {p.rating?.toFixed(1)} · 리뷰 {p.reviewCount.toLocaleString()}개
                <span className="text-xs"> ({seller.name})</span>
              </p>
            ) : null}
          </div>

          <div className="tabular">
            {p.listPrice && p.listPrice > s.current.price && (
              <p className="text-sm text-muted line-through">{won(p.listPrice)}</p>
            )}
            <p className="flex items-baseline gap-2">
              {p.discount > 0 && <span className="text-2xl font-black text-brand">{p.discount}%</span>}
              <span className="text-[28px] font-black">
                {won(s.current.price)}
                {p.isOption && <span className="text-xl text-muted">~</span>}
              </span>
            </p>
            {p.isOption && <p className="text-xs text-muted">여러 용량·맛 중 가장 싼 옵션 기준이에요.</p>}
            <p className="mt-1 text-xs text-muted">
              {shortDate(s.current.date)} 기준 · {seller.name} 판매가
            </p>
          </div>

          {p.unit && (
            <div className="flex items-center justify-between rounded-xl bg-brand-soft px-4 py-3 tabular">
              <span className="text-sm font-semibold">{p.unit.label} 가격</span>
              <span>
                <b className="text-lg text-brand">{won(p.unit.value)}</b>
                <span className="ml-1 text-xs text-muted">
                  (총 {p.grams! >= 1000 ? `${+(p.grams! / 1000).toFixed(2)}kg` : `${p.grams}g`})
                </span>
              </span>
            </div>
          )}
        </div>
      </div>

      <Card title="지금 사도 될까?">
        <div className="grid grid-cols-2 gap-3">
          <VerdictCard verdict={s.verdict} note={verdictNote} />
          <div className="flex flex-col justify-center gap-2 rounded-2xl border border-line p-4 text-sm tabular">
            <div className="flex justify-between">
              <span className="text-muted">현재가</span>
              <b>{won(s.current.price)}</b>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">역대 최저</span>
              <b className="text-low">{won(s.allTimeMin)}</b>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">3개월 최고</span>
              <b className="text-high">{won(s.windowMax)}</b>
            </div>
          </div>
        </div>
        {s.verdict !== "collecting" && s.position !== null && (
          <div className="mt-5">
            <div className="relative h-3 rounded-full" style={{ background: "linear-gradient(90deg,var(--low),var(--normal),var(--high))" }}>
              <div className="absolute -top-1.5 h-6 w-1.5 rounded-full bg-ink ring-2 ring-surface" style={{ left: `calc(${s.position * 100}% - 3px)` }} />
            </div>
            <div className="mt-2 flex justify-between text-xs text-muted tabular">
              <span>저점 기준 {won(s.lowLine)}</span>
              <span>고점 기준 {won(s.highLine)}</span>
            </div>
          </div>
        )}
      </Card>

      <Card title="가격 변동 그래프">
        <PriceChart points={p.history.map((h) => ({ date: h.date, price: h.price }))} />
        <p className="mt-2 text-xs text-muted">기록 시작 {shortDate(p.history[0].date)} · 매일 새벽 업데이트</p>
      </Card>

      <Card title="판매처별 가격">
        <ul className="divide-y divide-line">
          <li className="flex items-center gap-3 py-3">
            <span className="flex-1 font-semibold">{seller.name}</span>
            <b className="tabular">{won(s.current.price)}</b>
            <a href={sellerUrl} target="_blank" rel="nofollow noopener noreferrer" className="rounded-lg bg-ink px-3 py-1.5 text-sm font-semibold text-bg">
              보러 가기
            </a>
          </li>
          {coupang && (
            <li className="flex items-center gap-3 py-3">
              <span className="flex-1 font-semibold">쿠팡</span>
              <span className="text-sm text-muted">쿠팡에서 확인</span>
              <a href={coupang} target="_blank" rel="sponsored nofollow noopener" className="rounded-lg bg-[#e52528] px-3 py-1.5 text-sm font-semibold text-white">
                쿠팡에서 보기
              </a>
            </li>
          )}
        </ul>
        <p className="mt-2 text-xs text-muted">
          {coupang && "쿠팡 링크는 쿠팡 파트너스 링크이며, 쿠팡 상품은 용량·구성이 다를 수 있어요. "}
          다른 쇼핑몰 가격 비교는 준비 중이에요.
        </p>
      </Card>

      <Card title="성분 정보">
        <p className="rounded-xl bg-surface-2 p-4 text-sm text-muted">조단백·조지방·칼로리 등 성분 비교는 준비 중이에요.</p>
      </Card>

      {related.length > 0 && (
        <Card title={`${p.brand}의 다른 ${cat.kind}`}>
          <ProductRail products={related} />
        </Card>
      )}

      <div className="sticky bottom-[60px] z-10 flex gap-2 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur">
        {coupang && (
          <a href={coupang} target="_blank" rel="sponsored nofollow noopener" className="flex-1 rounded-xl bg-[#e52528] py-3.5 text-center font-bold text-white">
            쿠팡에서 보기
          </a>
        )}
        <a href={sellerUrl} target="_blank" rel="nofollow noopener noreferrer" className="flex-1 rounded-xl bg-brand py-3.5 text-center font-bold text-white">
          {seller.name}에서 {won(s.current.price)}
          {p.isOption ? "~" : ""}
        </a>
      </div>
    </article>
  );
}
