import Link from "next/link";
import type { Product } from "@/lib/data";
import { Thumb } from "./Thumb";
import { CompareToggle, SaveToggle } from "./CompareButton";
import { PriceTag } from "./PriceTag";

const fmt = (v: number | undefined) => (v === undefined ? "-" : `${Math.round(v)}`);

/**
 * 상품 카드(목록용): 위쪽은 사진·브랜드·이름·가격, 아래쪽은 핵심 성분 세 칸 + 비교담기.
 * 찜·비교담기 버튼은 링크 바깥에 둔다 (링크 안에 버튼을 넣으면 HTML 규칙 위반이고 보조기기가 헷갈린다).
 */
export function ProductRow({ p, rank }: { p: Product; rank?: number }) {
  const dm = p.ing?.dryMatter;
  const stats: [string, number | undefined, boolean][] = [
    ["단백질", dm?.protein, true],
    ["지방", dm?.fat, false],
    ["탄수화물", dm?.carbs, false],
  ];
  return (
    <div className="relative overflow-hidden rounded-3xl bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.04),0_4px_16px_rgba(0,0,0,0.04)] ring-1 ring-line/70 transition hover:ring-brand/50">
      <Link href={`/p/${p.id}/`} className="flex gap-4 p-4 pb-3">
        <div className="relative w-[92px] shrink-0 md:w-[112px]">
          <Thumb image={p.image} alt={p.name} brand={p.brand} category={p.category} size="sm" />
          {rank && (
            <span className="absolute -left-1.5 -top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-brand text-sm font-black text-white shadow">
              {rank}
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1 pr-7">
          <p className="text-[15px] font-extrabold leading-tight">{p.brand ?? "브랜드 미상"}</p>
          <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-muted">{p.name}</p>
          {p.grainFree && (
            <span className="mt-1.5 inline-block rounded-md bg-normal-bg px-1.5 py-0.5 text-[11px] font-bold text-normal">그레인프리</span>
          )}
          {p.price && (
            <div className="mt-1.5">
              <PriceTag price={p.price} />
            </div>
          )}
        </div>
      </Link>
      <SaveToggle id={p.id} className="absolute right-2 top-2" />

      {/* 핵심 성분 (수분 제외) + 비교담기 */}
      <div className="flex items-center gap-2 border-t border-line/70 bg-surface-2/50 px-4 py-2.5">
        {dm?.protein !== undefined ? (
          <dl className="grid flex-1 grid-cols-3 gap-1 tabular md:max-w-md">
            {stats.map(([label, v, main]) => (
              <div key={label}>
                <dt className="text-[11px] text-muted">{label}</dt>
                <dd className={`text-lg leading-tight font-black ${main ? "text-brand" : ""}`}>
                  {fmt(v)}
                  <span className="text-xs font-bold">%</span>
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="flex-1 py-1.5 text-xs text-muted">성분표를 정리하고 있어요</p>
        )}
        {p.ing && <CompareToggle id={p.id} className="ml-auto shrink-0" />}
      </div>
    </div>
  );
}

export function ProductList({ products, ranked }: { products: Product[]; ranked?: boolean }) {
  return (
    <ul className="space-y-3 pt-2">
      {products.map((p, i) => (
        <li key={p.id}>
          <ProductRow p={p} rank={ranked ? i + 1 : undefined} />
        </li>
      ))}
    </ul>
  );
}
