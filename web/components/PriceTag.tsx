import type { PriceSummary } from "@/lib/prices";
import { won } from "@/lib/format";

/** 목록에 붙는 짧은 가격 배지: 최근 최저가 > 평균 대비 > 저점 순으로 하나만 */
export function priceBadge(p: PriceSummary): string | null {
  if (p.lowestDays) return `${p.lowestDays}일 최저가`;
  if (p.vsAvg !== null && p.vsAvg <= -3) return `평균보다 ${Math.round(-p.vsAvg)}% 싸요`;
  if (p.verdict === "low") return "저점";
  return null;
}

/** 목록·카드용 가격 한 덩어리: 판매가, 단위 가격, 배지 */
export function PriceTag({ price, size = "sm" }: { price: PriceSummary; size?: "sm" | "md" }) {
  const badge = priceBadge(price);
  return (
    <div className="tabular">
      <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
        <b className={size === "md" ? "text-lg font-black" : "text-[15px] font-black"}>{won(price.current)}</b>
        {badge && <span className="rounded bg-low-bg px-1.5 py-0.5 text-[10px] font-bold text-low">{badge}</span>}
      </p>
      {price.unit && (
        <p className="text-[11px] text-muted">
          {price.unit.label} {won(price.unit.value)}
        </p>
      )}
    </div>
  );
}
