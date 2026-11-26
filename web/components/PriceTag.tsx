import type { PriceSummary } from "@/lib/prices";
import { won } from "@/lib/format";

/** 목록에 붙는 짧은 가격 배지: 최근 최저가 > 평균 대비 > 저점 순으로 하나만 */
export function priceBadge(p: PriceSummary): string | null {
  if (p.lowestDays) return `${p.lowestDays}일 최저가`;
  if (p.vsAvg !== null && p.vsAvg <= -3) return `평균보다 ${Math.round(-p.vsAvg)}% 싸요`;
  if (p.verdict === "low") return "저점";
  return null;
}

/** 로켓배송 표시 (쿠팡 API가 알려 주는 값) */
export function RocketBadge({ className = "", short = false }: { className?: string; short?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-0.5 rounded-md bg-sky-soft px-1.5 py-0.5 text-[11px] font-extrabold whitespace-nowrap text-sky ${className}`}>
      <svg viewBox="0 0 16 16" className="h-3 w-3" fill="currentColor" aria-hidden>
        <path d="M9.6 1.4c2.2-.6 4.2-.5 4.9.1.6.7.7 2.7.1 4.9-.5 1.8-1.7 3.6-3.4 5l.2 2.1c0 .3-.1.5-.3.7l-1.7 1.1c-.3.2-.7 0-.8-.3l-.6-2-2.4-2.4-2-.6c-.3-.1-.5-.5-.3-.8l1.1-1.7c.2-.2.4-.3.7-.3l2.1.2c1.4-1.7 3.2-2.9 5-3.4Zm1.5 2.4a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2ZM3.3 10.9c.5-.5 1.3-.5 1.8 0s.5 1.3 0 1.8c-.6.6-2.6 1.1-2.6 1.1s.3-2.3.8-2.9Z" />
      </svg>
      {short ? "로켓" : "로켓배송"}
    </span>
  );
}

/** 목록·카드용 가격 한 덩어리: 판매가(+로켓배송), 단위 가격·가격 배지 */
export function PriceTag({ price, size = "sm" }: { price: PriceSummary; size?: "sm" | "md" | "lg" }) {
  const badge = priceBadge(price);
  const amount = size === "lg" ? "text-[19px] leading-tight" : size === "md" ? "text-lg" : "text-[15px]";
  return (
    <div className="tabular">
      <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
        <b className={`${amount} font-black tracking-tight`}>{won(price.current)}</b>
        {price.rocket && <RocketBadge />}
      </p>
      {(price.unit || badge) && (
        <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-muted">
          {price.unit && (
            <span>
              {price.unit.label} {won(price.unit.value)}
            </span>
          )}
          {badge && <span className="rounded bg-low-bg px-1.5 py-px text-[10px] font-bold text-low">{badge}</span>}
        </p>
      )}
    </div>
  );
}
