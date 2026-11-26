import Link from "next/link";
import { CATEGORIES, PAGE_SIZE, SORT_KEYS, sortLabel, sortedCategoryProducts, type CategoryKey, type SortKey } from "@/lib/data";
import { hasAnyPrice, koDate, lastCollected } from "@/lib/prices";
import { coupangCategoryLink } from "@/lib/coupang";
import { ProductRow } from "./ProductRow";
import { AllergyFilterList } from "./AllergyFilter";
import { DragRail } from "./DragRail";

export function categoryHref(category: CategoryKey, sort: SortKey, page = 1): string {
  const base = sort === "popular" ? `/c/${category}/` : `/c/${category}/s/${sort}/`;
  return page === 1 ? base : `${base}${page}/`;
}

export function pageCount(category: CategoryKey, sort: SortKey): number {
  return Math.max(1, Math.ceil(sortedCategoryProducts(category, sort).length / PAGE_SIZE));
}

const SORT_NOTE: Record<SortKey, string> = {
  popular: "성분표를 확인한 상품부터 보여 드려요.",
  "low-price": "쿠팡 판매가가 낮은 순이에요.",
  "unit-price": "용량이 달라도 비교할 수 있게 100g당 가격이 낮은 순이에요.",
  protein: "수분을 뺀 기준으로 단백질 함량이 높은 순이에요.",
  "low-fat": "수분을 뺀 기준으로 지방 함량이 낮은 순이에요.",
  "low-carb": "수분을 뺀 기준으로 탄수화물(추정)이 낮은 순이에요.",
  "grain-free": "원료 목록에 곡물이 없는 상품이에요 (추정).",
};

export function CategoryList({ category, sort, page }: { category: CategoryKey; sort: SortKey; page: number }) {
  const all = sortedCategoryProducts(category, sort);
  const pages = Math.max(1, Math.ceil(all.length / PAGE_SIZE));
  const items = all.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const coupang = coupangCategoryLink(category);
  const collected = hasAnyPrice() ? lastCollected() : null;
  const from = Math.max(1, Math.min(page - 2, pages - 4));
  const nums = Array.from({ length: Math.min(5, pages) }, (_, i) => from + i);

  return (
    <div className="min-h-full">
      <div className="px-5 pb-3 pt-6">
        <h1 className="text-[26px] font-black tracking-tight">{CATEGORIES[category].name}</h1>
        <p className="text-sm text-muted">{all.length.toLocaleString()}개 상품</p>
      </div>

      <div className="sticky top-[97px] z-10 bg-bg">
        <DragRail className="flex gap-2 overflow-x-auto px-5 py-2.5">
        {SORT_KEYS.map((s) => (
          <Link
            key={s}
            href={categoryHref(category, s)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm ${s === sort ? "bg-accent font-bold text-on-accent" : "bg-surface-2 font-semibold text-muted"}`}
          >
            {sortLabel(s, category)}
          </Link>
        ))}
        </DragRail>
      </div>

      <div className="space-y-2 px-5 py-3">
        <p className="text-xs text-muted">
          <b className="text-ink">{sortLabel(sort, category)}</b> · {sort === "unit-price" && category.endsWith("supplement") ? "용량이 달라도 비교할 수 있게 1g당 가격이 낮은 순이에요." : SORT_NOTE[sort]}
          {collected && ` 가격은 ${koDate(collected)} 쿠팡 기준이며 지금과 다를 수 있어요.`}
        </p>

        {items.length ? (
          <AllergyFilterList
            young={category.startsWith("dog") ? "퍼피" : "키튼"}
            items={items.map((p) => ({
              id: p.id,
              allergens: p.allergens,
              facets: { protein: p.ing?.dryMatter.protein, fat: p.ing?.dryMatter.fat, carbs: p.ing?.dryMatter.carbs, grainFree: p.grainFree, stages: p.stages },
              node: <ProductRow p={p} />,
            }))}
          />
        ) : (
          <div className="rounded-2xl bg-surface p-6 text-center text-sm text-muted">
            {sortedCategoryProducts(category, "popular").length
              ? "아직 이 조건에 맞는 상품이 없어요."
              : `${CATEGORIES[category].name}는 준비 중이에요. 곧 상품을 추가할게요.`}
            <div className="mt-4">
              <Link href="/c/dog-food/" className="rounded-full bg-brand px-4 py-2 font-bold text-white">
                강아지 사료 보러 가기
              </Link>
            </div>
          </div>
        )}

        {coupang && (
          <a
            href={coupang}
            target="_blank"
            rel="sponsored nofollow noopener"
            className="flex items-center justify-between rounded-2xl bg-[#e52528] px-4 py-3 text-white"
          >
            <span className="font-bold">쿠팡에서 {CATEGORIES[category].name} 더 보기</span>
            <span aria-hidden>›</span>
          </a>
        )}
      </div>

      {pages > 1 && (
        <nav className="flex items-center justify-center gap-1.5 px-4 pb-8 tabular">
          {page > 1 && (
            <Link href={categoryHref(category, sort, page - 1)} className="rounded-lg px-3 py-2 text-sm text-muted">
              ‹ 이전
            </Link>
          )}
          {nums.map((n) => (
            <Link
              key={n}
              href={categoryHref(category, sort, n)}
              className={`min-w-9 rounded-lg px-2 py-2 text-center text-sm ${n === page ? "bg-ink font-bold text-bg" : "text-muted"}`}
            >
              {n}
            </Link>
          ))}
          {page < pages && (
            <Link href={categoryHref(category, sort, page + 1)} className="rounded-lg px-3 py-2 text-sm text-muted">
              다음 ›
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
