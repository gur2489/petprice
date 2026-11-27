import { CATEGORIES, getProducts } from "@/lib/data";
import { canCompare } from "@/lib/compare-basis";

export const dynamic = "force-static";

// 검색 페이지가 브라우저에서 불러가는 가벼운 상품 목록
export function GET() {
  const rows = getProducts().map((p) => [
    p.id,
    p.name,
    p.brand ?? "",
    CATEGORIES[p.category].name,
    p.ing?.dryMatter.protein ?? null,
    p.ing?.dryMatter.fat ?? null,
    canCompare(p) ? 1 : 0,
    p.image ?? "",
    p.price?.current ?? null,
  ]);
  return Response.json(rows);
}
