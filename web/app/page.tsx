import Link from "next/link";
import {
  CATEGORIES,
  NOT_FOR_PICKS,
  byPopularity,
  getCategoryProducts,
  getProducts,
  lastUpdated,
  type CategoryKey,
} from "@/lib/data";
import { shortDate } from "@/lib/format";
import { ProductCard } from "@/components/ProductCard";

const ICON: Record<CategoryKey, string> = {
  "dog-food": "🐶🍚",
  "dog-supplement": "🐶💊",
  "cat-food": "🐱🍚",
  "cat-supplement": "🐱💊",
};

export default function Home() {
  const products = getProducts();
  const inStock = products.filter(
    (p) => !p.stats.current.soldOut && p.stats.current.price >= 5000 && !NOT_FOR_PICKS.test(p.title),
  );
  const lows = inStock.filter((p) => p.stats.verdict === "low").sort(byPopularity).slice(0, 8);
  const deals = inStock
    .filter((p) => p.discount >= 20 && (p.reviewCount ?? 0) >= 10)
    .sort((a, b) => b.discount - a.discount || byPopularity(a, b))
    .slice(0, 8);

  return (
    <div className="space-y-8">
      <section className="rounded-2xl bg-surface border border-line p-6">
        <h1 className="text-2xl font-extrabold leading-tight">
          우리 아이 사료·영양제,
          <br />
          지금 사도 되는 가격일까?
        </h1>
        <p className="mt-2 text-sm text-muted">
          {products.length.toLocaleString()}개 상품의 가격을 매일 기록해 저점·고점을 알려드려요. 마지막 업데이트{" "}
          {shortDate(lastUpdated())}
        </p>
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {(Object.keys(CATEGORIES) as CategoryKey[]).map((key) => (
            <Link
              key={key}
              href={`/c/${key}/`}
              className="rounded-xl bg-surface-2 p-4 text-center hover:ring-2 hover:ring-accent"
            >
              <div className="text-2xl">{ICON[key]}</div>
              <div className="mt-1 font-semibold">{CATEGORIES[key].name}</div>
              <div className="text-xs text-muted">{getCategoryProducts(key).length.toLocaleString()}개</div>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-lg font-bold mb-3">🔥 지금 저점인 상품</h2>
        {lows.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {lows.map((p) => (
              <ProductCard key={p.id} p={p} />
            ))}
          </div>
        ) : (
          <p className="rounded-xl bg-surface border border-line p-4 text-sm text-muted">
            가격 기록을 쌓는 중이에요. 2주 정도 지나면 평소보다 싸진 상품을 여기서 알려드릴게요.
          </p>
        )}
      </section>

      <section>
        <h2 className="text-lg font-bold mb-3">할인 폭이 큰 인기 상품</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {deals.map((p) => (
            <ProductCard key={p.id} p={p} />
          ))}
        </div>
      </section>
    </div>
  );
}
