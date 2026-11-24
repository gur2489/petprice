import Link from "next/link";
import type { Product } from "@/lib/data";
import { Thumb } from "./Thumb";
import { CompareToggle, SaveToggle } from "./CompareButton";
import { PriceTag } from "./PriceTag";
import { Tags } from "./ProductTags";

const r = (v: number | undefined) => (v === undefined ? "-" : `${Math.round(v)}%`);

/**
 * 세로 목록 한 줄: 왼쪽 사진, 오른쪽 브랜드·이름·성분 세 칸.
 * 찜·비교담기 버튼은 링크 바깥에 둔다 (링크 안에 버튼을 넣으면 HTML 규칙 위반이고 보조기기가 헷갈린다).
 */
export function ProductRow({ p, rank, highlight }: { p: Product; rank?: number; highlight?: string | null }) {
  const dm = p.ing?.dryMatter;
  const href = `/p/${p.id}/`;
  return (
    <div className="relative flex gap-3.5 py-4">
      <Link href={href} tabIndex={-1} aria-hidden className="relative w-[112px] shrink-0 self-start overflow-hidden rounded-2xl">
        <Thumb image={p.image} alt="" brand={p.brand} category={p.category} size="sm" />
        {rank && <span className="absolute left-0 top-0 rounded-br-2xl bg-brand px-2 py-0.5 text-[13px] font-black text-white">{rank}위</span>}
      </Link>
      <div className="min-w-0 flex-1">
        <Link href={href} className="group block pr-8">
          {highlight && <p className="mb-1 inline-block rounded-md bg-brand-soft px-1.5 py-0.5 text-[11px] font-extrabold text-brand">{highlight}</p>}
          <p className="text-[13px] font-extrabold">{p.brand ?? "브랜드 미상"}</p>
          <p className="mt-0.5 line-clamp-2 text-[14px] leading-snug text-ink/80 group-hover:underline">{p.name}</p>
        </Link>
        <div className="mt-1.5">
          <Tags p={p} />
        </div>
        {p.price && (
          <div className="mt-1.5">
            <PriceTag price={p.price} />
          </div>
        )}
        <div className="mt-2">
          {dm?.protein !== undefined ? (
            <dl className="flex gap-1.5 tabular">
              {(
                [
                  ["단백질", dm.protein, "bg-brand-soft text-brand"],
                  ["지방", dm.fat, "bg-surface-2"],
                  ["탄수", dm.carbs, "bg-surface-2"],
                ] as const
              ).map(([label, v, tone]) => (
                <div key={label} className={`rounded-lg px-2 py-1 text-center ${tone}`}>
                  <dt className="text-[11px] font-semibold opacity-80">{label}</dt>
                  <dd className="text-[15px] leading-tight font-black">{r(v)}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-xs text-muted">성분표를 정리하고 있어요</p>
          )}
        </div>
        {/* 바로 쿠팡으로 가거나 비교함에 담는다 */}
        <div className="mt-2.5 flex items-center justify-end gap-1.5">
          <a
            href={p.link}
            target="_blank"
            rel="sponsored nofollow noopener"
            className="flex h-8 items-center rounded-full bg-[#e52528] px-3 text-[13px] font-extrabold text-white"
          >
            쿠팡에서 보기
          </a>
          {p.ing && <CompareToggle id={p.id} size="icon" className="shrink-0" />}
        </div>
      </div>
      <SaveToggle id={p.id} className="absolute -right-1 top-3" />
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
