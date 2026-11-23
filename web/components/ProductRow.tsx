import Link from "next/link";
import { CATEGORIES, type Product } from "@/lib/data";
import { Thumb } from "./Thumb";
import { CompareToggle, SaveToggle } from "./CompareButton";
import { PriceTag } from "./PriceTag";

const fmt = (v: number | undefined) => (v === undefined ? "-" : `${Math.round(v)}%`);

/**
 * 가로형 상품 줄: 사진 · 브랜드/이름 · 핵심 성분 · 비교담기.
 * 비교담기 버튼은 링크 바깥에 둔다 (링크 안에 버튼을 넣으면 HTML 규칙 위반이고 보조기기가 헷갈린다).
 */
export function ProductRow({ p, rank }: { p: Product; rank?: number }) {
  const dm = p.ing?.dryMatter;
  const tag = p.grainFree ? "그레인프리" : CATEGORIES[p.category].kind;
  return (
    <div className="relative rounded-2xl border border-line bg-surface hover:border-accent">
      <span className="absolute -top-2 left-3 z-[1] rounded-md bg-ink px-2 py-0.5 text-[11px] font-bold text-bg">
        {rank ? `${rank}위` : tag}
      </span>
      <Link href={`/p/${p.id}/`} className="flex gap-3 p-3">
        <div className="w-[104px] shrink-0">
          <Thumb image={p.image} alt={p.name} brand={p.brand} category={p.category} size="sm" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="pr-7 text-[15px] font-extrabold leading-tight">{p.brand ?? "브랜드 미상"}</p>
          <p className="mt-0.5 line-clamp-2 pr-7 text-xs text-muted">{p.name}</p>
          {p.price && (
            <div className="mt-1.5">
              <PriceTag price={p.price} />
            </div>
          )}
          {/* 아래 오른쪽 비교담기 버튼 자리(pb-9)를 비워 둔다 */}
          <div className={`mt-auto flex flex-col items-end gap-1 pt-2 ${p.ing ? "pb-9" : ""}`}>
            {dm?.protein !== undefined ? (
              <>
                <span className="rounded-md border border-line px-1.5 py-0.5 text-[11px] font-semibold tabular">
                  지방 {fmt(dm.fat)} · 탄수 {fmt(dm.carbs)}
                </span>
                <span className="text-xl font-black tabular">
                  <span className="text-xs font-bold text-muted">단백질 </span>
                  {fmt(dm.protein)}
                </span>
              </>
            ) : (
              <span className="text-xs text-muted">성분표 준비 중</span>
            )}
          </div>
        </div>
      </Link>
      <SaveToggle id={p.id} className="absolute right-1 top-1" />
      {p.ing && (
        <div className="absolute bottom-3 right-3">
          <CompareToggle id={p.id} />
        </div>
      )}
    </div>
  );
}

export function ProductList({ products, ranked }: { products: Product[]; ranked?: boolean }) {
  return (
    <ul className="space-y-4 pt-2 md:grid md:grid-cols-2 md:gap-4 md:space-y-0">
      {products.map((p, i) => (
        <li key={p.id}>
          <ProductRow p={p} rank={ranked ? i + 1 : undefined} />
        </li>
      ))}
    </ul>
  );
}
