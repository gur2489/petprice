import { CATEGORIES, getProducts } from "@/lib/data";
import { per1000kcal } from "@/lib/energy";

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
      // 열량: 표기값, 없으면 보증성분으로 계산한 값 (kcalCalc)
      kcal: p.energy?.kcal ?? null,
      kcalCalc: !!p.energy?.calculated,
      per1k: p.energy && p.ing
        ? Object.fromEntries(
            (["protein", "fat", "carbs"] as const)
              .map((k) => [k, per1000kcal(p.ing!.asFed[k], p.energy!.kcal)])
              .filter(([, v]) => v !== undefined),
          )
        : {},
      sizes: p.sizes,
      origin: p.ing?.origin ?? null,
      price: p.price?.current ?? null,
      per100g: p.price?.unit ? Math.round(p.price.unit.per100g) : null,
      // 마이펫 추천용
      cat: p.category,
      allergens: p.allergens,
      stages: p.stages,
      extras: [p.ing?.other, p.ing?.ingredients.join(",")].filter(Boolean).join(" | "),
    };
  }
  return Response.json(rows);
}
