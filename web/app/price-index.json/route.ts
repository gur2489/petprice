import { getAllActiveProducts, isAlertLow } from "@/lib/data";
import { getPriceHistory } from "@/lib/prices";

export const dynamic = "force-static";

// 상품별 가격 요약. 가격 알림 발송(tools/send_alerts.py)이 읽는다. 가격 기록이 없거나 가격 이상으로 보류된 상품은 빠진다.
// low: 사이트의 '평소보다 싸지면' 알림 기준(lib/data.ts isAlertLow)을 여기서 미리 계산해 둔다 (기준을 두 군데 두지 않으려고)
export function GET() {
  const rows: Record<string, unknown> = {};
  // 같은 제품의 다른 용량·판매처 페이지에서도 알림을 신청할 수 있어 판매 중인 모든 상품을 담는다
  for (const p of getAllActiveProducts()) {
    if (!p.price) continue;
    const last30 = getPriceHistory(p.id).slice(-30).map((x) => x.price);
    rows[p.id] = {
      name: p.name,
      brand: p.brand,
      category: p.category,
      image: p.image,
      current: p.price.current,
      min30: Math.min(...last30),
      avg30: Math.round(last30.reduce((a, b) => a + b, 0) / last30.length),
      asOf: p.price.asOf,
      asOfTime: p.price.asOfTime,
      days: p.price.days,
      vsAvg: p.price.vsAvg === null ? null : Math.round(p.price.vsAvg * 10) / 10,
      low: isAlertLow(p),
      stale: false,
    };
  }
  return Response.json(rows);
}
