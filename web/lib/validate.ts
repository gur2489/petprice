// 성분 수치 자동 검사: 말이 안 되는 값은 화면에 내보내지 않는다 (빌드할 때마다 모든 상품에 적용).
//
// 틀린 성분이 보이는 것보다 '확인 중'으로 두는 편이 낫다는 원칙(2026-11-26)에 따라,
// 아래 조건 중 하나라도 걸리면 그 상품의 성분 수치 전체를 보류한다. 원재료 목록은 따로 보여 준다.
//
// 기준 (건식 사료, 포장 표기 % 기준). 범위는 시판 건식 사료에서 벗어나기 어려운 넓은 값으로 잡았다:
//  - 단백질·지방·섬유·회분·수분을 더한 값이 100을 넘음 → 표를 잘못 읽은 것
//  - 수분 14% 초과 (소프트·동결건조·에어드라이 제품 제외)
//  - 조회분 2% 미만 또는 12% 초과, 조섬유 15% 초과
//  - 수분 제외 단백질 15% 미만 또는 70% 초과, 지방 4% 미만 또는 40% 초과
//  - 칼슘 4% 초과, 인 3% 초과
//  - 표기 열량과 보증성분으로 계산한 열량이 20% 넘게 차이 남 → 성분과 열량이 다른 제품 것일 수 있음
//    (계산식의 평균 오차는 약 7%로 알려져 있어 20%는 넉넉한 기준)

import type { Nutrient } from "./nutrition";
import { foodEnergy } from "./energy";

type Values = Partial<Record<Nutrient, number>>;

const SPECIAL_TEXTURE = /소프트|동결|로우|raw|에어\s*드라이|air\s*dr|화식|반건조|세미모이스트/i;

/** 문제가 없으면 null, 있으면 보류 이유 */
export function nutritionProblem(name: string, category: string, n: Values | null | undefined, labelKcal: number | null | undefined): string | null {
  if (!n || !category.endsWith("food")) return null;
  const { protein, fat, fiber, ash, moisture, calcium, phosphorus } = n;
  const sum = [protein, fat, fiber, ash, moisture].reduce<number>((a, v) => a + (v ?? 0), 0);
  if (sum > 100) return `주요 성분 합이 100%를 넘어요 (${sum.toFixed(1)}%)`;
  if (moisture !== undefined && moisture > 14 && !SPECIAL_TEXTURE.test(name)) return `건식 사료인데 수분이 ${moisture}%예요`;
  if (ash !== undefined && (ash < 2 || ash > 12)) return `조회분 ${ash}%는 건식 사료로 보기 어려워요`;
  if (fiber !== undefined && fiber > 15) return `조섬유 ${fiber}%는 건식 사료로 보기 어려워요`;
  if (calcium !== undefined && calcium > 4) return `칼슘 ${calcium}%는 너무 높아요`;
  if (phosphorus !== undefined && phosphorus > 3) return `인 ${phosphorus}%는 너무 높아요`;
  if (moisture !== undefined && moisture < 100) {
    const dm = (v: number) => (v / (100 - moisture)) * 100;
    if (protein !== undefined && (dm(protein) < 15 || dm(protein) > 70)) return `수분 제외 단백질 ${dm(protein).toFixed(1)}%는 범위를 벗어나요`;
    if (fat !== undefined && (dm(fat) < 4 || dm(fat) > 40)) return `수분 제외 지방 ${dm(fat).toFixed(1)}%는 범위를 벗어나요`;
  }
  if (labelKcal && labelKcal > 500) {
    const calc = foodEnergy(n, null);
    if (calc && Math.abs(calc.kcal - labelKcal) / labelKcal > 0.2)
      return `표기 열량(${labelKcal.toLocaleString()})과 성분으로 계산한 열량(${calc.kcal.toLocaleString()})이 크게 달라요`;
  }
  return null;
}

// 상품명에 적힌 주원료가 원재료 목록에 아예 없으면 다른 제품의 성분표가 붙었을 가능성이 크다
const MAIN_PROTEIN: [RegExp, RegExp][] = [
  [/연어|살몬/, /연어|살몬|salmon/i],
  [/양고기|램(?!프)/, /양|램|lamb/i],
  [/오리|덕(?!트)/, /오리|덕|duck/i],
  [/소고기|비프/, /소고기|쇠고기|소|비프|beef/i],
  [/칠면조|터키/, /칠면조|터키|turkey/i],
  [/흰살생선|화이트\s*피쉬/, /흰살생선|화이트\s*피쉬|대구|명태|whitefish/i],
  [/돼지|포크/, /돼지|포크|pork/i],
  [/사슴/, /사슴|venison/i],
  [/캥거루/, /캥거루|kangaroo/i],
  [/토끼/, /토끼|rabbit/i],
  [/참치/, /참치|tuna/i],
];

/** 상품명의 주원료가 원재료에 없으면 그 이유 (원재료가 없거나 상품명에 주원료가 없으면 null) */
export function ingredientProblem(name: string, ingredients: string | null | undefined): string | null {
  if (!ingredients) return null;
  // '오리지널'의 '오리'처럼 주원료가 아닌 낱말은 빼고 본다
  const n = name.replace(/오리지[널날]|오리젠|덕트|프레리|프레이리/g, " ");
  for (const [inName, inList] of MAIN_PROTEIN) {
    if (inName.test(n) && !inList.test(ingredients)) return `상품명의 주원료가 원재료 목록에 없어요`;
  }
  return null;
}
