import Link from "next/link";
import type { Product } from "@/lib/data";
import { won } from "@/lib/format";
import { VerdictBadge } from "./Verdict";
import { Thumb } from "./Thumb";

export function ProductCard({ p }: { p: Product }) {
  const soldOut = p.stats.current.soldOut;
  return (
    <Link
      href={`/p/${p.id}/`}
      className={`flex gap-3 rounded-xl border border-line bg-surface p-3 hover:border-accent transition-colors ${soldOut ? "opacity-60" : ""}`}
    >
      <Thumb brand={p.brand} title={p.title} size="sm" />
      <div className="min-w-0 flex-1">
        <div className="text-xs text-muted truncate">{p.brand ?? "브랜드 미상"}</div>
        <div className="text-sm font-medium leading-snug line-clamp-2">{p.name}</div>
        <div className="mt-1 flex items-baseline gap-1.5 tabular">
          {p.discount > 0 && <span className="text-sm font-bold text-low">{p.discount}%</span>}
          <span className="font-bold">
            {won(p.stats.current.price)}
            {p.isOption && "~"}
          </span>
          {soldOut && <span className="text-xs text-muted">품절</span>}
        </div>
        <div className="mt-1 flex items-center gap-2 text-xs text-muted tabular">
          <VerdictBadge verdict={p.stats.verdict} small />
          {p.unit && (
            <span>
              {p.unit.label} {won(p.unit.value)}
            </span>
          )}
          {p.reviewCount ? <span>리뷰 {p.reviewCount.toLocaleString()}</span> : null}
        </div>
      </div>
    </Link>
  );
}
