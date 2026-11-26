// 사료 열량과 '같은 열량당' 영양소 양.
//
// - 열량은 포장·공식 홈페이지 표기값을 먼저 쓴다.
// - 표기값이 없으면 보증성분으로 계산한다 (수정 애트워터 계수, 미국 사료 규정에 쓰이는 식):
//     ME(kcal/kg) = 10 × (3.5 × 조단백 + 8.5 × 조지방 + 3.5 × NFE)
//     NFE = 100 − 조단백 − 조지방 − 조섬유 − 조회분 − 수분   (모두 포장 표기 %)
//   계산값은 실제 열량과 다를 수 있어 화면에 '계산값'이라고 알린다.
// - 1,000kcal당 영양소(g) = 표기 % × 10 ÷ (kcal/kg) × 1000
//   열량이 다른 사료를 '같은 열량만큼 먹였을 때' 영양소가 얼마나 드는지 비교하는 값이다 (AAFCO 영양 기준 표기 방식).

import type { Nutrient } from "./nutrition";

export type Energy = { kcal: number; calculated: boolean };

type Values = Partial<Record<Nutrient, number>>;

/** 사료 열량 (kcal/kg). 표기값이 없고 계산에 필요한 성분이 하나라도 없으면 null */
export function foodEnergy(asFed: Values | undefined, labelKcal: number | null | undefined): Energy | null {
  if (labelKcal && labelKcal > 500) return { kcal: Math.round(labelKcal), calculated: false };
  if (!asFed) return null;
  const { protein, fat, fiber, ash, moisture } = asFed;
  if ([protein, fat, fiber, ash, moisture].some((v) => v === undefined)) return null;
  const nfe = 100 - protein! - fat! - fiber! - ash! - moisture!;
  if (nfe < 0) return null;
  const kcal = 10 * (3.5 * protein! + 8.5 * fat! + 3.5 * nfe);
  // 건식·습식 사료의 정상 범위를 벗어나면 성분표를 잘못 읽은 것으로 보고 쓰지 않는다
  if (kcal < 500 || kcal > 6000) return null;
  return { kcal: Math.round(kcal), calculated: true };
}

/** 1,000kcal당 영양소 양(g). 표기 함량이나 열량이 없으면 undefined */
export function per1000kcal(asFedPct: number | undefined, kcalPerKg: number | undefined): number | undefined {
  if (asFedPct === undefined || !kcalPerKg) return undefined;
  return Math.round(((asFedPct * 10) / kcalPerKg) * 1000 * 10) / 10;
}

/** 하루 급여량(g)과 그 안에 든 영양소 양(g) */
export function dailyAmounts(dailyKcal: number, kcalPerKg: number, asFed: Values) {
  const grams = (dailyKcal / kcalPerKg) * 1000;
  const g = (k: Nutrient) => (asFed[k] === undefined ? undefined : Math.round(grams * asFed[k]! / 100 * 10) / 10);
  return { grams: Math.round(grams), protein: g("protein"), fat: g("fat"), carbs: g("carbs"), fiber: g("fiber") };
}
