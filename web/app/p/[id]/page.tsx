import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CATEGORIES, SELLERS, getProduct, getProducts, byPopularity } from "@/lib/data";
import { MIN_DAYS_FOR_VERDICT } from "@/lib/stats";
import { shortDate, won } from "@/lib/format";
import { coupangFor } from "@/lib/coupang";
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
  const coupang = coupangFor(p);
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
              {shortDate(s.current.date)} 기준 참고 가격 ({seller.name})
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

      {coupang && (
        <Card title="쿠팡에서 사기">
          <a
            href={coupang.href}
            target="_blank"
            rel="sponsored nofollow noopener"
            className="flex items-center justify-between rounded-2xl bg-[#e52528] px-5 py-4 text-white"
          >
            <span>
              <span className="block text-xs opacity-90">로켓배송·와우 할인은 쿠팡에서 확인</span>
              <span className="text-lg font-extrabold">{coupang.label}</span>
            </span>
            <span className="text-2xl" aria-hidden>
              ›
            </span>
          </a>
          <p className="mt-2 text-xs text-muted">
            쿠팡 파트너스 링크입니다.
            {coupang.exact
              ? " 쿠팡 상품은 용량·구성이 다를 수 있으니 쿠팡에서 확인하세요."
              : " 쿠팡 검색 결과로 이동해요. 같은 용량인지 확인하고 구매하세요."}
          </p>
        </Card>
      )}

      <Card title="가격 기록 출처">
        <p className="text-sm text-muted">
          이 페이지의 가격과 그래프는{" "}
          <a href={sellerUrl} target="_blank" rel="nofollow noopener noreferrer" className="underline">
            {seller.name}
          </a>{" "}
          판매가를 매일 기록한 값이에요. 다른 쇼핑몰 가격 비교는 준비 중이에요.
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

      {coupang && (
        <div className="sticky bottom-[60px] z-10 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur">
          <a
            href={coupang.href}
            target="_blank"
            rel="sponsored nofollow noopener"
            className="block rounded-xl bg-[#e52528] py-3.5 text-center font-bold text-white"
          >
            {coupang.label}
          </a>
        </div>
      )}
    </article>
  );
}
