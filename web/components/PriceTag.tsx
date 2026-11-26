import type { PriceSummary } from "@/lib/prices";
import { won, wonUnit } from "@/lib/format";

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
      {/* 로켓: 몸통·둥근 창·양 날개·불꽃 (앞으로 기울임) */}
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden>
        <g transform="rotate(40 8 8)">
          <path d="M6.6 12.2h2.8L8 15.6Z" fill="#ff8a3d" />
          <path d="M5.3 8.6 3 11.2v1.6l2.3-1Zm5.4 0 2.3 2.6v1.6l-2.3-1Z" fill="currentColor" />
          <path fillRule="evenodd" d="M8 .6c2.3 1.9 2.9 4.7 2.9 7.6v4H5.1v-4C5.1 5.3 5.7 2.5 8 .6Zm0 4.3a1.35 1.35 0 1 0 0 2.7 1.35 1.35 0 0 0 0-2.7Z" fill="currentColor" />
        </g>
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
              {price.unit.label} {wonUnit(price.unit.value)}
            </span>
          )}
          {badge && <span className="rounded bg-low-bg px-1.5 py-px text-[10px] font-bold text-low">{badge}</span>}
        </p>
      )}
    </div>
  );
}
