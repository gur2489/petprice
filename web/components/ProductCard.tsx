import Link from "next/link";
import type { Product } from "@/lib/data";
import { Thumb } from "./Thumb";
import { DragRail } from "./DragRail";
import { RocketBadge } from "./PriceTag";
import { won } from "@/lib/format";
import { CompareToggle } from "./CompareButton";
import { canCompare, kcalBasis } from "@/lib/compare-basis";

const r = (v: number | undefined) => (v === undefined ? "-" : `${Math.round(v)}`);

/** 성분 값 색: 기준을 넘는 값만 (고단백·저지방·저탄수 태그와 같은 기준) */
const tone = (k: "protein" | "fat" | "carbs", v: number | undefined) =>
  v === undefined ? "" : k === "protein" && v >= 38 ? "text-brand" : k === "fat" && v <= 13 ? "text-sky" : k === "carbs" && v <= 25 ? "text-lilac" : "";

/** 카드 아래 성분 세 칸 (수분 제외). 값이 없어도 같은 높이를 차지해 카드끼리 줄이 맞는다. */
export function NutrientLine({ p }: { p: Product }) {
  const dm = p.ing?.dryMatter;
  const k1 = kcalBasis(p);
  if (dm?.protein === undefined && k1)
    return (
      <dl className="grid h-[42px] grid-cols-3 items-center rounded-xl bg-surface-2 tabular" title="수분 표기가 없어 1,000kcal당 양으로 보여 드려요">
        <div className="text-center text-[10px] leading-tight font-semibold text-muted">
          1,000
          <br />
          kcal당
        </div>
        {(
          [
            ["단백질", k1.protein],
            ["지방", k1.fat],
          ] as const
        ).map(([label, v]) => (
          <div key={label} className="border-l border-line text-center">
            <dt className="text-[10px] leading-tight font-semibold text-muted">{label}</dt>
            <dd className="text-[14px] leading-tight font-black">
              {Math.round(v)}
              <span className="text-[10px]">g</span>
            </dd>
          </div>
        ))}
      </dl>
    );
  if (dm?.protein === undefined)
    return (
      <p className="flex h-[42px] items-center justify-center rounded-xl bg-surface-2 text-[11px] text-muted">
        {p.category.endsWith("goods") ? "용품 · 가격 비교" : p.ing?.asFed.protein !== undefined ? "수분 표기 없음" : "성분표 준비 중"}
      </p>
    );
  return (
    <dl className="grid h-[42px] grid-cols-3 items-center rounded-xl bg-surface-2 tabular">
      {(
        [
          ["protein", "단백질", dm.protein],
          ["fat", "지방", dm.fat],
          ["carbs", "탄수", dm.carbs],
        ] as const
      ).map(([k, label, v], i) => (
        <div key={k} className={`text-center ${i ? "border-l border-line" : ""}`}>
          <dt className="text-[10px] leading-tight font-semibold text-muted">{label}</dt>
          <dd className={`text-[14px] leading-tight font-black ${tone(k, v)}`}>
            {r(v)}
            <span className="text-[10px]">%</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * 사진형 상품 카드 (가로 줄·격자 공용).
 * 나란히 놓인 카드끼리 같은 줄에 같은 정보가 오도록 칸마다 높이를 고정한다:
 *   사진 → 브랜드 → 상품명(두 줄) → 가격(+로켓배송) → 성분 세 칸
 */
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
        <p className="mt-2.5 truncate text-[12px] font-extrabold text-muted">{p.brand ?? "브랜드 미상"}</p>
        <p className="line-clamp-2 h-[2.7em] text-[13.5px] leading-[1.35] font-semibold group-hover:underline">{p.name}</p>
        <div className="mt-1.5 flex h-[24px] items-center gap-1 overflow-hidden tabular">
          {p.price ? (
            <>
              <b className="shrink-0 text-[16px] font-black tracking-tight">{won(p.price.current)}</b>
              {p.price.rocket && <RocketBadge short />}
            </>
          ) : (
            <span className="text-[12px] text-muted">가격 확인 중</span>
          )}
        </div>
        <div className="mt-1.5">
          <NutrientLine p={p} />
        </div>
      </Link>
      {canCompare(p) && (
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
