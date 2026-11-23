import { CATEGORIES, getProducts } from "@/lib/data";

export const dynamic = "force-static";

// 비교 보드가 브라우저에서 불러가는 상품 성분 목록
export function GET() {
  const rows: Record<string, unknown> = {};
  for (const p of getProducts()) {
    rows[p.id] = {
      name: p.name,
      brand: p.brand,
      category: CATEGORIES[p.category].name,
      image: p.image,
      link: p.link,
      dm: p.ing?.dryMatter ?? {},
      fed: p.ing?.asFed ?? {},
      // 원료 순서를 믿을 수 없는 상품은 주원료를 비워 둔다
      top: p.ing && p.ingredientsOrdered ? p.ing.ingredients.slice(0, 3) : [],
      grainFree: p.grainFree,
      kcal: p.kcal,
      sizes: p.sizes,
      origin: p.ing?.origin ?? null,
      price: p.price?.current ?? null,
      per100g: p.price?.unit ? Math.round(p.price.unit.per100g) : null,
    };
  }
  return Response.json(rows);
}
