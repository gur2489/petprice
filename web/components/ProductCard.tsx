import Link from "next/link";
import type { Product } from "@/lib/data";
import { Thumb } from "./Thumb";
import { DragRail } from "./DragRail";
import { PriceTag } from "./PriceTag";

/** 성분 요약 한 줄: 단백질·지방 (수분 제외 기준) */
export function NutrientChips({ p, size = "sm" }: { p: Product; size?: "sm" | "md" }) {
  const dm = p.ing?.dryMatter;
  const cls = size === "sm" ? "px-1.5 py-0.5 text-[11px]" : "px-2.5 py-1 text-sm";
  if (!p.ing) return <span className="text-xs text-muted">성분표 준비 중</span>;
  if (!dm || dm.protein === undefined) {
    // 영양제처럼 함량 없이 원료만 있는 경우
    const first = p.ing.ingredients[0];
    return first ? (
      <span className={`inline-block max-w-full truncate rounded-md bg-surface-2 font-semibold ${cls}`}>주원료 {first}</span>
    ) : (
      <span className="text-xs text-muted">성분표 준비 중</span>
    );
  }
  return (
    <span className="flex flex-wrap gap-1 tabular">
      <span className={`rounded-md bg-brand-soft font-bold text-brand ${cls}`}>단백질 {Math.round(dm.protein)}%</span>
      {dm.fat !== undefined && (
        <span className={`rounded-md bg-surface-2 font-semibold text-ink ${cls}`}>지방 {Math.round(dm.fat)}%</span>
      )}
      {p.grainFree && <span className={`rounded-md bg-normal-bg font-semibold text-normal ${cls}`}>그레인프리</span>}
    </span>
  );
}

/** 사진형 상품 카드 (격자·가로 줄 공용) */
export function ProductCard({ p, rank }: { p: Product; rank?: number }) {
  return (
    <Link href={`/p/${p.id}/`} className="group block">
      <div className="relative">
        <Thumb image={p.image} alt={p.name} brand={p.brand} category={p.category} size="md" />
        {rank !== undefined && (
          <span className="absolute left-0 top-0 rounded-br-xl rounded-tl-xl bg-ink/85 px-2 py-0.5 text-sm font-extrabold text-white">
            {rank}
          </span>
        )}
      </div>
      <div className="mt-2 space-y-1">
        <div className="text-xs font-semibold text-muted truncate">{p.brand ?? "브랜드 미상"}</div>
        <div className="text-[13px] leading-snug line-clamp-2 min-h-[2.5em] group-hover:underline">{p.name}</div>
        {p.price && <PriceTag price={p.price} />}
        <NutrientChips p={p} />
      </div>
    </Link>
  );
}

/** 가로로 넘기는 상품 줄 */
export function ProductRail({ products, ranked }: { products: Product[]; ranked?: boolean }) {
  return (
    <DragRail className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2">
      {products.map((p, i) => (
        <div key={p.id} className="w-[38%] shrink-0 md:w-[22%]">
          <ProductCard p={p} rank={ranked ? i + 1 : undefined} />
        </div>
      ))}
    </DragRail>
  );
}

/** 격자 */
export function ProductGrid({ products }: { products: Product[] }) {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-4">
      {products.map((p) => (
        <ProductCard key={p.id} p={p} />
      ))}
    </div>
  );
}
