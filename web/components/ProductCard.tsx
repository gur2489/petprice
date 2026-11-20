import Link from "next/link";
import type { Product } from "@/lib/data";
import { won } from "@/lib/format";
import { VerdictBadge } from "./Verdict";
import { Thumb } from "./Thumb";

/** 사진형 상품 카드 (격자·가로 줄 공용) */
export function ProductCard({ p, rank }: { p: Product; rank?: number }) {
  const soldOut = p.stats.current.soldOut;
  return (
    <Link href={`/p/${p.id}/`} className="group block">
      <div className={`relative ${soldOut ? "opacity-60" : ""}`}>
        <Thumb image={p.image} alt={p.name} brand={p.brand} category={p.category} size="md" />
        {rank !== undefined && (
          <span className="absolute left-0 top-0 rounded-br-xl rounded-tl-xl bg-ink/85 px-2 py-0.5 text-sm font-extrabold text-white">
            {rank}
          </span>
        )}
        {soldOut && (
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="rounded-full bg-black/60 px-3 py-1 text-xs font-bold text-white">품절</span>
          </span>
        )}
      </div>
      <div className="mt-2 space-y-0.5">
        <div className="text-xs font-semibold text-muted truncate">{p.brand ?? "브랜드 미상"}</div>
        <div className="text-[13px] leading-snug line-clamp-2 min-h-[2.5em] group-hover:underline">{p.name}</div>
        <div className="flex items-baseline gap-1 tabular">
          {p.discount > 0 && <span className="font-extrabold text-brand">{p.discount}%</span>}
          <span className="font-extrabold">
            {won(p.stats.current.price)}
            {p.isOption && <span className="text-muted font-semibold">~</span>}
          </span>
        </div>
        {p.unit && (
          <div className="text-xs text-muted tabular">
            {p.unit.label} {won(p.unit.value)}
          </div>
        )}
        <div className="flex items-center gap-1.5 pt-0.5 text-xs text-muted tabular">
          {p.reviewCount ? (
            <span>
              <span className="text-star">★</span> {p.rating?.toFixed(1)} ({p.reviewCount.toLocaleString()})
            </span>
          ) : null}
        </div>
        {p.stats.verdict !== "collecting" && (
          <div className="pt-1">
            <VerdictBadge verdict={p.stats.verdict} small />
          </div>
        )}
      </div>
    </Link>
  );
}

/** 가로로 넘기는 상품 줄 */
export function ProductRail({ products, ranked }: { products: Product[]; ranked?: boolean }) {
  return (
    <div className="rail -mx-4 flex gap-3 overflow-x-auto px-4 pb-2">
      {products.map((p, i) => (
        <div key={p.id} className="w-[38%] shrink-0">
          <ProductCard p={p} rank={ranked ? i + 1 : undefined} />
        </div>
      ))}
    </div>
  );
}

/** 격자 */
export function ProductGrid({ products }: { products: Product[] }) {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-6">
      {products.map((p) => (
        <ProductCard key={p.id} p={p} />
      ))}
    </div>
  );
}
