export type PricePoint = { date: string; price: number; soldOut: boolean };

export type Verdict = "low" | "normal" | "high" | "collecting";

export type PriceStats = {
  current: PricePoint;
  days: number; // 기록된 날 수 (전체)
  windowMin: number;
  windowMax: number;
  windowAvg: number;
  lowLine: number; // 이 가격 이하면 "저점"
  highLine: number; // 이 가격 이상이면 "고점"
  allTimeMin: number;
  verdict: Verdict;
  /** 기간 최저~최고 사이에서 현재가의 위치 (0~1) */
  position: number | null;
};

/** 판정에 필요한 최소 기록 일수: 비교할 날이 하나라도 있으면 바로 보여 준다 (문구에 실제 기록 일수를 함께 쓴다) */
export const MIN_DAYS_FOR_VERDICT = 2;
const WINDOW_DAYS = 90;

function daysBefore(date: string, days: number): string {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

/** 최근 3개월 가격으로 현재가가 싼지 비싼지 판정한다. points는 날짜순. */
export function computeStats(points: PricePoint[]): PriceStats {
  const current = points[points.length - 1];
  const since = daysBefore(current.date, WINDOW_DAYS);
  const inWindow = points.filter((p) => p.date >= since && !p.soldOut);
  const basis = inWindow.length ? inWindow : points;
  const prices = basis.map((p) => p.price);
  const windowMin = Math.min(...prices);
  const windowMax = Math.max(...prices);
  const windowAvg = prices.reduce((a, b) => a + b, 0) / prices.length;
  const range = windowMax - windowMin;
  const lowLine = windowMin + range * 0.25;
  const highLine = windowMax - range * 0.25;

  let verdict: Verdict = "normal";
  if (basis.length < MIN_DAYS_FOR_VERDICT || range === 0) verdict = "collecting";
  else if (current.price <= lowLine) verdict = "low";
  else if (current.price >= highLine) verdict = "high";

  return {
    current,
    days: points.length,
    windowMin,
    windowMax,
    windowAvg,
    lowLine,
    highLine,
    allTimeMin: Math.min(...points.map((p) => p.price)),
    verdict,
    position: range > 0 ? (current.price - windowMin) / range : null,
  };
}

export const VERDICT_LABEL: Record<Verdict, string> = {
  low: "저점 도달",
  normal: "평소 가격",
  high: "고점",
  collecting: "가격 수집 중",
};
