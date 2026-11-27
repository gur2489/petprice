// 사료를 무엇으로 비교할 수 있는지.
//
// - 수분 표기가 있으면 '수분 제외' 값으로 비교한다 (기본).
// - 수분 표기가 없으면 수분 제외 값을 계산할 수 없다. 수분을 짐작해 넣지 않는다 (건식 사료 표기 수분은 6.5~14%로 제각각이라
//   짐작하면 단백질이 3%p 가까이 틀릴 수 있다).
//   대신 열량 표기(kcal/kg)가 있으면 '1,000kcal당 g'으로 비교한다. 포장 표기 %와 표기 열량은 둘 다 수분이 든 그대로의 값이라
//   수분 없이도 정확하다. 보증성분으로 계산한 열량은 수분이 있어야 나오므로 여기에 해당하지 않는다.

import type { Product } from "./data";
import { per1000kcal } from "./energy";

/** 수분 표기 없이 표기 열량으로만 비교할 수 있는 사료의 1,000kcal당 단백질·지방(g). 해당하지 않으면 null */
export function kcalBasis(p: Product): { protein: number; fat: number } | null {
  if (p.ing?.dryMatter.protein !== undefined) return null;
  const a = p.ing?.asFed;
  const e = p.energy;
  if (!a || a.protein === undefined || a.fat === undefined || !e || e.calculated) return null;
  return { protein: per1000kcal(a.protein, e.kcal)!, fat: per1000kcal(a.fat, e.kcal)! };
}

/** 비교함에 담을 수 있는 사료·영양제 (수분 제외 값 또는 1,000kcal당 값이 있음). 간식·용품은 사료와 섞어 비교하지 않는다 */
export const canCompare = (p: Product) =>
  !/-(treat|goods)$/.test(p.category) && (p.ing?.dryMatter.protein !== undefined || kcalBasis(p) !== null);
