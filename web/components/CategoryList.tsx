import Link from "next/link";
import { CATEGORIES, PAGE_SIZE, SORTS, sortedCategoryProducts, type CategoryKey, type SortKey } from "@/lib/data";
import { coupangCategoryLink } from "@/lib/coupang";
import { ProductGrid } from "./ProductCard";

export function categoryHref(category: CategoryKey, sort: SortKey, page = 1): string {
  const base = sort === "popular" ? `/c/${category}/` : `/c/${category}/s/${sort}/`;
  return page === 1 ? base : `${base}${page}/`;
}

export function pageCount(category: CategoryKey, sort: SortKey): number {
  return Math.max(1, Math.ceil(sortedCategoryProducts(category, sort).length / PAGE_SIZE));
}

export function CategoryList({ category, sort, page }: { category: CategoryKey; sort: SortKey; page: number }) {
  const all = sortedCategoryProducts(category, sort);
  const pages = Math.max(1, Math.ceil(all.length / PAGE_SIZE));
  const items = all.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const coupang = coupangCategoryLink(category);

  // 현재 페이지 주변 5개만 보여 준다
  const from = Math.max(1, Math.min(page - 2, pages - 4));
  const nums = Array.from({ length: Math.min(5, pages) }, (_, i) => from + i);

  return (
    <div className="bg-surface min-h-full">
      <div className="px-4 pt-5 pb-3">
        <h1 className="text-xl font-extrabold">{CATEGORIES[category].name}</h1>
        <p className="text-sm text-muted">
          {all.length.toLocaleString()}개 상품
          {sort === "popular" ? "" : sort === "grain-free" ? " · 원료에 곡물이 없는 상품 (추정)" : " · 성분표가 있는 상품만, 수분 제외 기준"}
        </p>
      </div>

      <div className="rail sticky top-[101px] z-10 flex gap-2 overflow-x-auto border-b border-line bg-surface px-4 py-2.5">
        {(Object.keys(SORTS) as SortKey[]).map((s) => (
          <Link
            key={s}
            href={categoryHref(category, s)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm ${
              s === sort ? "bg-ink font-bold text-bg" : "bg-surface-2 text-muted"
            }`}
          >
            {SORTS[s]}
          </Link>
        ))}
      </div>

      {coupang && (
        <div className="px-4 pt-4">
          <a
            href={coupang}
            target="_blank"
            rel="sponsored nofollow noopener"
            className="flex items-center justify-between rounded-2xl bg-[#e52528] px-4 py-3 text-white"
          >
            <span className="font-bold">쿠팡에서 {CATEGORIES[category].name} 둘러보기</span>
            <span aria-hidden>›</span>
          </a>
        </div>
      )}

      <div className="px-4 py-5">
        <ProductGrid products={items} />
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
