import Link from "next/link";
import type { Product } from "@/lib/data";
import { Thumb } from "./Thumb";
import { CompareToggle, SaveToggle } from "./CompareButton";
import { PriceTag } from "./PriceTag";
import { Tags } from "./ProductTags";

const r = (v: number | undefined) => (v === undefined ? "-" : `${Math.round(v)}%`);

/**
 * 세로 목록 한 줄. 어느 줄이든 같은 자리에 같은 정보가 오도록 순서를 고정한다:
 *   브랜드·태그 → 상품명(두 줄 자리) → 가격(+로켓배송) → 성분 세 칸 + 비교 버튼
 * 찜·비교담기 버튼은 링크 바깥에 둔다 (링크 안에 버튼을 넣으면 HTML 규칙 위반이고 보조기기가 헷갈린다).
 */
export function ProductRow({ p, rank, highlight }: { p: Product; rank?: number; highlight?: string | null }) {
  const dm = p.ing?.dryMatter;
  const href = `/p/${p.id}/`;
  return (
    <div className="relative flex gap-3.5 py-4">
      <Link href={href} tabIndex={-1} aria-hidden className="relative w-[104px] shrink-0 self-start overflow-hidden rounded-2xl">
        <Thumb image={p.image} alt="" brand={p.brand} category={p.category} size="sm" />
        {rank && <span className="absolute left-0 top-0 rounded-br-2xl bg-brand px-2 py-0.5 text-[13px] font-black text-white">{rank}위</span>}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <Link href={href} className="group block pr-9">
          <div className="flex min-h-[20px] flex-wrap items-center gap-x-1.5 gap-y-1">
            <span className="text-[12px] font-extrabold text-muted">{p.brand ?? "브랜드 미상"}</span>
            {highlight && <span className="rounded-md bg-brand-soft px-1.5 py-0.5 text-[11px] font-extrabold text-brand">{highlight}</span>}
            <Tags p={p} />
          </div>
          <p className="mt-0.5 line-clamp-2 min-h-[2.6em] text-[14.5px] leading-[1.3] font-semibold group-hover:underline">{p.name}</p>
          <div className="mt-1.5 min-h-[25px]">
            {p.price ? <PriceTag price={p.price} size="lg" /> : <p className="pt-0.5 text-[13px] text-muted">쿠팡 가격 확인 중</p>}
          </div>
        </Link>
        <div className="mt-2.5 flex items-stretch gap-1.5">
          {dm?.protein !== undefined ? (
            <dl className="grid flex-1 grid-cols-3 rounded-xl bg-surface-2 py-1.5 tabular">
              {(
                [
                  ["단백질", dm.protein],
                  ["지방", dm.fat],
                  ["탄수", dm.carbs],
                ] as const
              ).map(([label, v], i) => (
                <div key={label} className={`text-center ${i ? "border-l border-line" : ""}`}>
                  <dt className="text-[11px] font-semibold text-muted">{label}</dt>
                  <dd className={`text-[15px] leading-tight font-black ${i === 0 ? "text-brand" : ""}`}>{r(v)}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="flex flex-1 items-center justify-center rounded-xl bg-surface-2 py-2.5 text-xs text-muted">성분표를 정리하고 있어요</p>
          )}
          {p.ing && <CompareToggle id={p.id} size="row" />}
        </div>
      </div>
      <SaveToggle id={p.id} className="absolute -right-1.5 top-2.5" />
    </div>
  );
}

export function ProductList({ products, ranked }: { products: Product[]; ranked?: boolean }) {
  return (
    <ul className="divide-y divide-line">
      {products.map((p, i) => (
        <li key={p.id}>
          <ProductRow p={p} rank={ranked ? i + 1 : undefined} />
        </li>
      ))}
    </ul>
  );
}
