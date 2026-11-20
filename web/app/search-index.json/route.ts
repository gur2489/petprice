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
    // 어바웃펫 이미지 서버는 150·288·500 크기만 허용한다
    p.image ? p.image.replace(/w=\d+&h=\d+/, "w=150&h=150") : "",
  ]);
  return Response.json(rows);
}
