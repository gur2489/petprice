import { CATEGORIES, getProducts } from "@/lib/data";

export const dynamic = "force-static";

// 검색 페이지가 브라우저에서 불러가는 가벼운 상품 목록
export function GET() {
  const rows = getProducts().map((p) => [
    p.id,
    p.name,
    p.brand ?? "",
    CATEGORIES[p.category].name,
    p.stats.current.price,
    p.stats.current.soldOut ? 1 : 0,
    p.reviewCount ?? 0,
  ]);
  return Response.json(rows);
}
