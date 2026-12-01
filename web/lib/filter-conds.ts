// 분류 화면 조건 칩(고단백·저탄수…)의 기준. 서버(어떤 칩을 보일지)와 브라우저(실제로 거르기)가 함께 쓴다.
import type { Stage } from "./lifestage";

/** 조건 칩에 쓰는 상품 성분 (수분 제외 %) */
export type Facets = { protein?: number; fat?: number; carbs?: number; grainFree: boolean; stages: Stage[] };

export type Cond = "protein" | "carbs" | "fat" | "grainFree" | "young" | "senior";

/** 조건 기준값: 칩에 그대로 보여 줘서 무엇으로 걸렀는지 알 수 있게 한다 */
export const COND: Record<Cond, { label: (young: string) => string; test: (f: Facets) => boolean }> = {
  protein: { label: () => "고단백 35%↑", test: (f) => (f.protein ?? 0) >= 35 },
  carbs: { label: () => "저탄수 30%↓", test: (f) => f.carbs !== undefined && f.carbs <= 30 },
  fat: { label: () => "저지방 14%↓", test: (f) => f.fat !== undefined && f.fat <= 14 },
  grainFree: { label: () => "그레인프리", test: (f) => f.grainFree },
  young: { label: (y) => y, test: (f) => f.stages.includes("puppy") || f.stages.includes("all") },
  senior: { label: () => "시니어", test: (f) => f.stages.includes("senior") || f.stages.includes("all") },
};

export const CONDS = Object.keys(COND) as Cond[];

type FacetSource = { ing: { dryMatter: { protein?: number; fat?: number; carbs?: number } } | null; grainFree: boolean; stages: Stage[] };

export function facetsOf(p: FacetSource): Facets {
  return { protein: p.ing?.dryMatter.protein, fat: p.ing?.dryMatter.fat, carbs: p.ing?.dryMatter.carbs, grainFree: p.grainFree, stages: p.stages };
}

/** 맞는 상품이 하나라도 있는 조건만 (없는 조건은 칩을 보이지 않는다) */
export function availableConds(list: FacetSource[]): Cond[] {
  const fs = list.map(facetsOf);
  return CONDS.filter((c) => fs.some((f) => COND[c].test(f)));
}
