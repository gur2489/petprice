import Link from "next/link";
// 브라우저에서도 그린다(분류 화면 거르기, components/AllergyFilter.tsx). lib/data 는 서버 전용이라 타입만 가져온다
import type { Product } from "@/lib/data";
import { Thumb } from "./Thumb";
import { CompareToggle, SaveToggle } from "./CompareButton";
import { PriceTag } from "./PriceTag";
import { Tags } from "./ProductTags";
import { canCompare, kcalBasis } from "@/lib/compare-basis";

const r = (v: number | undefined) => (v === undefined ? "-" : `${Math.round(v)}%`);

/** 성분 칸 값 색: 기준을 넘는 값만 색으로 짚어 준다 (고단백·저지방·저탄수 태그와 같은 기준) */
const tone = (label: string, v: number | undefined) =>
  v === undefined ? "" : label === "단백질" && v >= 38 ? "text-brand" : label === "지방" && v <= 13 ? "text-sky" : label === "탄수" && v <= 25 ? "text-lilac" : "";

/**
 * 세로 목록 한 줄. 어느 줄이든 같은 자리에 같은 정보가 오도록 짠다:
 *   윗부분: 사진(정사각) | 브랜드·태그, 상품명 / 가격은 사진 아래 선에 맞춘다
 *   아랫부분: 줄 전체 너비의 성분 세 칸 + 비교 버튼
 * 찜·비교담기 버튼은 링크 바깥에 둔다 (링크 안에 버튼을 넣으면 HTML 규칙 위반이고 보조기기가 헷갈린다).
 */
export function ProductRow({ p, rank, highlight }: { p: Product; rank?: number; highlight?: string | null }) {
  const dm = p.ing?.dryMatter;
  const k1 = kcalBasis(p);
  const href = `/p/${p.id}/`;
  return (
    <div className="relative py-4">
      <div className="flex gap-3.5">
        <Link href={href} tabIndex={-1} aria-hidden className="relative w-[108px] shrink-0 self-start overflow-hidden rounded-2xl">
          <Thumb image={p.image} alt="" brand={p.brand} category={p.category} size="sm" />
          {rank && <span className="absolute left-0 top-0 rounded-br-2xl bg-brand px-2 py-0.5 text-[13px] font-black text-white">{rank}위</span>}
        </Link>
        <Link href={href} className="group flex min-h-[108px] min-w-0 flex-1 flex-col pr-8">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
            <span className="text-[12px] font-extrabold text-muted">{p.brand ?? "브랜드 미상"}</span>
            {highlight && <span className="rounded-md bg-brand-soft px-1.5 py-0.5 text-[11px] font-extrabold text-brand">{highlight}</span>}
            <Tags p={p} />
          </div>
          <p className="mt-1 line-clamp-2 text-[15px] leading-[1.35] font-semibold group-hover:underline">{p.name}</p>
          <div className="mt-auto pt-2">
            {p.price ? <PriceTag price={p.price} size="lg" /> : <p className="text-[13px] font-semibold text-muted">쿠팡 가격 확인 중</p>}
          </div>
        </Link>
      </div>
      {/* 용품은 성분표가 없어 성분 칸을 두지 않는다 */}
      {!p.category.endsWith("-goods") && (
      <div className="mt-3 flex items-stretch gap-1.5">
        {dm?.protein !== undefined ? (
          <dl className="grid flex-1 grid-cols-3 rounded-xl bg-surface-2 py-2 tabular">
            {(
              [
                ["단백질", dm.protein],
                ["지방", dm.fat],
                ["탄수", dm.carbs],
              ] as const
            ).map(([label, v], i) => (
              <div key={label} className={`flex items-baseline justify-center gap-1.5 ${i ? "border-l border-line" : ""}`}>
                <dt className="text-[12px] font-semibold text-muted">{label}</dt>
                <dd className={`text-[16px] leading-tight font-black ${tone(label, v)}`}>{r(v)}</dd>
              </div>
            ))}
          </dl>
        ) : k1 ? (
          // 수분 표기가 없는 사료: 표기 열량으로 1,000kcal당 g (수분을 짐작하지 않는다)
          <dl className="grid flex-1 grid-cols-3 rounded-xl bg-surface-2 py-2 tabular" title="수분 표기가 없어 1,000kcal당 양으로 보여 드려요">
            <div className="flex items-center justify-center text-[11px] leading-tight font-semibold text-muted">1,000kcal당</div>
            {(
              [
                ["단백질", k1.protein],
                ["지방", k1.fat],
              ] as const
            ).map(([label, v]) => (
              <div key={label} className="flex items-baseline justify-center gap-1.5 border-l border-line">
                <dt className="text-[12px] font-semibold text-muted">{label}</dt>
                <dd className="text-[16px] leading-tight font-black">{Math.round(v)}g</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="flex flex-1 items-center justify-center rounded-xl bg-surface-2 py-2 text-[12px] text-muted">
            {p.ing?.asFed.protein !== undefined ? "수분·열량 표기가 없어 비교할 수 없어요" : "성분표를 정리하고 있어요"}
          </p>
        )}
        {canCompare(p) && <CompareToggle id={p.id} size="row" />}
      </div>
      )}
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
