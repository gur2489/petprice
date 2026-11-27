import fs from "node:fs";
import path from "node:path";
import { getAllActiveProducts } from "@/lib/data";

export const dynamic = "force-static";

// 관리자 가격 확인 목록: 쿠팡 검색 한도 때문에 자동으로 다 확인하지 못한 상품을 관리자가 직접 열어 확인한다.
// 오래 확인하지 않은 상품부터. 쿠팡 주소는 파트너스 링크가 아닌 일반 상품 주소 (관리자 클릭이 실적으로 잡히지 않게).
// 주소 끝 #mnbap-price=<id>&p=<마지막 가격> 은 확장 프로그램이 '관리자 목록에서 연 페이지'만 읽게 하는 표시이고,
// 읽은 가격이 마지막 가격과 너무 다르면(절반 미만·두 배 초과) 다른 옵션을 읽은 것으로 보고 저장하지 않는 데 쓴다.
export function GET() {
  const file = path.join(process.cwd(), "..", "data", "prices.json");
  const raw: Record<string, { h: [string, number][]; seen?: string }> = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf-8")).products : {};
  const items = getAllActiveProducts()
    .filter((p) => p.coupangIds?.vendorItemId)
    .map((p) => {
      const c = p.coupangIds!;
      const r = raw[p.id];
      const last = r?.h?.length ? r.h[r.h.length - 1][1] : 0;
      const q = new URLSearchParams({ ...(c.itemId ? { itemId: c.itemId } : {}), vendorItemId: c.vendorItemId! });
      return {
        id: p.id,
        name: p.name,
        brand: p.brand,
        seen: r?.seen ?? "",
        price: last,
        vendorItemId: c.vendorItemId,
        url: `https://www.coupang.com/vp/products/${c.productId}?${q}#mnbap-price=${p.id}&p=${last}`,
      };
    })
    .sort((a, b) => a.seen.localeCompare(b.seen));
  // 이 시각 전에 저장된 직접 확인 가격은 쓰지 않는다 (data/manual-ignore.json, 2026-11-27 와우 회원가 섞임)
  const ig = path.join(process.cwd(), "..", "data", "manual-ignore.json");
  const ignoreBefore: string = fs.existsSync(ig) ? (JSON.parse(fs.readFileSync(ig, "utf-8")).before ?? "") : "";
  return Response.json({ items, ignoreBefore });
}
