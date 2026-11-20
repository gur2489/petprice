import Link from "next/link";
import { CATEGORIES, PAGE_SIZE, getCategoryProducts, type CategoryKey } from "@/lib/data";
import { ProductCard } from "./ProductCard";
import { coupangCategoryLink } from "@/lib/coupang";

export function CategoryList({ category, page }: { category: CategoryKey; page: number }) {
  const all = getCategoryProducts(category);
  const pages = Math.ceil(all.length / PAGE_SIZE);
  const items = all.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const coupang = coupangCategoryLink(category);
  const href = (n: number) => (n === 1 ? `/c/${category}/` : `/c/${category}/${n}/`);

  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between">
        <h1 className="text-xl font-bold">{CATEGORIES[category].name}</h1>
        <span className="text-sm text-muted">
          {all.length.toLocaleString()}개 · 리뷰 많은 순
        </span>
      </div>
      {coupang && (
        <a
          href={coupang}
          target="_blank"
          rel="sponsored nofollow noopener"
          className="block rounded-xl bg-[#e52528] px-4 py-3 text-center text-white font-semibold"
        >
          쿠팡에서 {CATEGORIES[category].name} 둘러보기
        </a>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {items.map((p) => (
          <ProductCard key={p.id} p={p} />
        ))}
      </div>
      {pages > 1 && (
        <nav className="flex flex-wrap gap-1.5 justify-center pt-2">
          {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
            <Link
              key={n}
              href={href(n)}
              className={`min-w-9 text-center rounded-lg px-2 py-1.5 text-sm ${n === page ? "bg-ink text-bg font-semibold" : "bg-surface border border-line"}`}
            >
              {n}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
