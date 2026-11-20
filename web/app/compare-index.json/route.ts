import { CATEGORIES, getProducts } from "@/lib/data";

export const dynamic = "force-static";

// 비교 페이지가 브라우저에서 불러가는 성분 목록 (성분표가 있는 상품만)
export function GET() {
  const rows: Record<string, unknown> = {};
  for (const p of getProducts()) {
    if (!p.ing) continue;
    rows[p.id] = {
      name: p.name,
      brand: p.brand,
      category: CATEGORIES[p.category].name,
      image: p.image,
      dm: p.ing.dryMatter,
      fed: p.ing.asFed,
      // 원료 순서를 믿을 수 없는 상품은 주원료를 비워 둔다
      top: p.ingredientsOrdered ? p.ing.ingredients.slice(0, 5) : [],
      count: p.ing.ingredients.length,
      grainFree: p.grainFree,
      age: p.ing.age,
      kcal: p.kcal,
      origin: p.ing.origin,
      other: p.ing.other,
    };
  }
  return Response.json(rows);
}
