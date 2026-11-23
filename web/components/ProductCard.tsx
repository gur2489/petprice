import Link from "next/link";
import type { Product } from "@/lib/data";
import { Thumb } from "./Thumb";
import { DragRail } from "./DragRail";
import { PriceTag } from "./PriceTag";
import { CompareToggle } from "./CompareButton";
import { Tags } from "./ProductTags";

const r = (v: number | undefined) => (v === undefined ? "-" : `${Math.round(v)}%`);

/** 성분 요약 한 줄: "43% 단백질" 크게 + 지방·탄수 작게 (쇼핑몰의 "할인율 가격" 자리) */
export function NutrientLine({ p }: { p: Product }) {
  const dm = p.ing?.dryMatter;
  if (dm?.protein === undefined) return <p className="text-xs text-muted">성분표 준비 중</p>;
  return (
    <div className="tabular">
      <p className="text-[17px] leading-tight font-black">
        <span className="text-brand">{r(dm.protein)}</span> <span className="text-[15px]">단백질</span>
      </p>
      <p className="mt-0.5 text-xs text-muted">
        지방 {r(dm.fat)} · 탄수 {r(dm.carbs)}
      </p>
    </div>
  );
}

/** 사진형 상품 카드 (가로 줄·격자 공용) */
export function ProductCard({ p, rank }: { p: Product; rank?: number }) {
  return (
    <div className="relative">
      <Link href={`/p/${p.id}/`} className="group block">
        <div className="relative overflow-hidden rounded-2xl bg-surface-2">
          <Thumb image={p.image} alt={p.name} brand={p.brand} category={p.category} size="md" />
          {rank !== undefined && (
            <span className="absolute left-0 top-0 rounded-br-2xl bg-brand px-2.5 py-1 text-sm font-black text-white">{rank}위</span>
          )}
        </div>
        <div className="mt-2.5 space-y-1.5">
          <div>
            <p className="truncate text-[13px] font-extrabold">{p.brand ?? "브랜드 미상"}</p>
            <p className="line-clamp-2 min-h-[2.6em] text-[13px] leading-snug text-ink/80 group-hover:underline">{p.name}</p>
          </div>
          {p.price && <PriceTag price={p.price} />}
          <NutrientLine p={p} />
          <Tags p={p} />
        </div>
      </Link>
      {p.ing && (
        <div className="pointer-events-none absolute inset-x-0 top-0 aspect-square">
          <CompareToggle id={p.id} size="icon" className="pointer-events-auto absolute bottom-2 right-2" />
        </div>
      )}
    </div>
  );
}

/** 가로로 넘기는 상품 줄 (앱 화면에서 3개 남짓 보이게) */
export function ProductRail({ products, ranked }: { products: Product[]; ranked?: boolean }) {
  return (
    <DragRail className="-mx-5 flex gap-3 overflow-x-auto px-5 pb-2">
      {products.map((p, i) => (
        <div key={p.id} className="w-[40%] shrink-0 sm:w-[30%]">
          <ProductCard p={p} rank={ranked ? i + 1 : undefined} />
        </div>
      ))}
    </DragRail>
  );
}

/** 격자 */
export function ProductGrid({ products }: { products: Product[] }) {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3">
      {products.map((p) => (
        <ProductCard key={p.id} p={p} />
      ))}
    </div>
  );
}
