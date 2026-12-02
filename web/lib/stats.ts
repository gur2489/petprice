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

/** 저점·고점 판정에 필요한 최소 기록 일수 (2026-12-02 사용자 결정: 7일. 전에는 2일이라 하루 몇십 원 오르내림에도 저점·고점이 붙었다) */
export const MIN_DAYS_FOR_VERDICT = 7;
/** 기간 중 최저~최고 폭이 평균의 이 비율보다 작으면 거의 안 움직인 것으로 보고 저점·고점을 붙이지 않는다 */
export const MIN_RANGE_RATIO = 0.05;

/**
 * 하루만 튄 가격 찾기: 앞날과 다음 날은 10% 안으로 비슷한데 그날만 20% 넘게 다른 값.
 * 쿠팡 타임딜일 수도, 일시적인 오류일 수도 있어(어느 쪽인지 확인할 수 없음) 그래프에서는 지우지 않고 표시만 하고,
 * 평균·최저·최고·저점 판정과 가격 알림 계산에서는 뺀다. 마지막 날(지금 가격)은 다음 날이 없어 대상이 아니다.
 */
export function markBlips(prices: number[]): boolean[] {
  const raw = prices.map((b, i) => {
    if (i === 0 || i === prices.length - 1) return false;
    const a = prices[i - 1];
    const c = prices[i + 1];
    return Math.abs(c / a - 1) < 0.1 && Math.abs(b / a - 1) > 0.2;
  });
  // 이웃한 날이 같이 걸리면 두 가격을 번갈아 오가는 것이라(예: 29,760 → 51,190 → 29,760 → 51,190) 튄 값이 아니다
  return raw.map((v, i) => v && !raw[i - 1] && !raw[i + 1]);
}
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
  else if (range / windowAvg < MIN_RANGE_RATIO) verdict = "normal";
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
