import { getProducts } from "@/lib/data";
import { getPriceHistory } from "@/lib/prices";

export const dynamic = "force-static";

// 가격 알림(docs/PRICE_ALERTS.md)이 읽는 상품별 가격 요약. 가격 기록이 없으면 빈 객체.
export function GET() {
  const rows: Record<string, { name: string; current: number; min30: number; avg30: number; asOf: string; stale: boolean }> = {};
  for (const p of getProducts()) {
    if (!p.price) continue;
    const last30 = getPriceHistory(p.id).slice(-30).map((x) => x.price);
    rows[p.id] = {
      name: p.name,
      current: p.price.current,
      min30: Math.min(...last30),
      avg30: Math.round(last30.reduce((a, b) => a + b, 0) / last30.length),
      asOf: p.price.asOf,
      stale: false,
    };
  }
  return Response.json(rows);
}
