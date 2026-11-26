import { getProducts } from "@/lib/data";

export const dynamic = "force-static";

// 관리자 용량 확인 목록: 100g당(영양제 1g당) 가격을 계산할 용량을 모르는 상품
// 쿠팡 주소는 파트너스 링크가 아닌 일반 상품 주소를 쓴다 (관리자 본인 클릭이 파트너스 실적으로 잡히지 않게).
// 주소 끝의 #mnbap=<id> 는 확장 프로그램이 '관리자 목록에서 연 페이지'만 읽게 하는 표시다.
export function GET() {
  const items = getProducts()
    .filter((p) => p.price && !p.price.unit && p.coupangIds?.vendorItemId)
    .map((p) => {
      const c = p.coupangIds!;
      const q = new URLSearchParams({ ...(c.itemId ? { itemId: c.itemId } : {}), vendorItemId: c.vendorItemId! });
      return {
        id: p.id,
        name: p.name,
        brand: p.brand,
        price: p.price!.current,
        vendorItemId: c.vendorItemId,
        url: `https://www.coupang.com/vp/products/${c.productId}?${q}#mnbap=${p.id}`,
      };
    });
  return Response.json({ items });
}
