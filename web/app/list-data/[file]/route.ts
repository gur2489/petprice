import { CATEGORIES, isGoods, sortKeysFor, sortedCategoryProducts, type CategoryKey } from "@/lib/data";

// 분류 전체 목록: /list-data/<분류>.json
// 분류 화면의 조건 칩·피할 원료로 거를 때, 페이지(40개) 안이 아니라 분류 전체에서 거르려고 브라우저가 받아 간다 (components/AllergyFilter.tsx).
// 목록 한 줄(ProductRow)을 그리는 데 필요한 값만 담는다 (원료 원문·영양 원문은 빼서 가볍게).
export const dynamic = "force-static";
export const dynamicParams = false;

const KEYS = (Object.keys(CATEGORIES) as CategoryKey[]).filter((k) => !isGoods(k));

export function generateStaticParams() {
  return KEYS.map((k) => ({ file: `${k}.json` }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const category = (await params).file.replace(/\.json$/, "") as CategoryKey;
  const all = sortedCategoryProducts(category, "popular");
  const items = all.map((p) => ({
    id: p.id,
    name: p.name,
    brand: p.brand,
    image: p.image,
    category: p.category,
    // 목록 한 줄(PriceTag)에 쓰는 값만
    price: p.price && { current: p.price.current, rocket: p.price.rocket, unit: p.price.unit, verdict: p.price.verdict, lowestDays: p.price.lowestDays, vsAvg: p.price.vsAvg === null ? null : Math.round(p.price.vsAvg * 10) / 10 },
    ing: p.ing ? { asFed: p.ing.asFed, dryMatter: p.ing.dryMatter } : null,
    grainFree: p.grainFree,
    energy: p.energy,
    allergens: p.allergens,
    stages: p.stages,
  }));
  // 정렬마다 순서 (화면에서 고른 정렬 그대로 거른다)
  const order = Object.fromEntries(sortKeysFor(category).map((s) => [s, sortedCategoryProducts(category, s).map((p) => p.id)]));
  return Response.json({ items, order });
}
