// 마이펫 정보로 사료를 골라 준다. (브라우저에서 실행, 순수 함수)
//
// 의학적 진단이 아니라 성분표로 할 수 있는 범위의 '참고 추천'이다.
// - 빼는 것: 다른 동물용, 피할 원료가 든 사료, 어린 아이에게 성견 전용 사료
// - 점수: 연령·체형·활동량·건강 고민·견종 크기에 맞는 성분이면 더하고, 맞지 않으면 뺀다
// - 하루 열량: 휴식기 에너지 요구량(RER = 70 × 체중^0.75) × 생애 단계 계수

import { ALLERGEN_LABEL, josa, type AllergenKey } from "./allergens";
import { petStage, type Stage } from "./lifestage";

export type Species = "dog" | "cat";
export type Concern = "weight" | "joint" | "skin" | "digest" | "kidney";

export const CONCERN_LABEL: Record<Concern, string> = {
  weight: "체중 관리",
  joint: "관절",
  skin: "피부·털",
  digest: "소화",
  kidney: "신장·요로",
};

export type Pet = {
  id: string;
  name: string;
  species: Species;
  years: number;
  months: number;
  weight: number | null;
  /** 강아지만: 다 컸을 때 크기 */
  size: "small" | "medium" | "large";
  body: "thin" | "ideal" | "chubby";
  activity: "low" | "normal" | "high";
  neutered: boolean;
  avoid: AllergenKey[];
  concerns: Concern[];
};

/** 추천에 쓰는 상품 정보 (compare-index.json 의 한 줄) */
export type RecRow = {
  name: string;
  brand: string | null;
  image: string | null;
  cat: string;
  dm: Record<string, number>;
  kcal: number | null;
  allergens: AllergenKey[] | null;
  stages: Stage[];
  /** 기타 성분 + 원료 목록 (관절·소화 성분 찾기용) */
  extras: string;
  price: number | null;
  per100g: number | null;
};

export type Fit = {
  id: string;
  row: RecRow;
  score: number;
  level: "good" | "ok" | "meh";
  reasons: string[];
  cautions: string[];
  /** 하루 급여량(g), 칼로리 정보가 있을 때만 */
  grams: number | null;
};

export type Excluded = { id: string; why: "allergy" | "unknown" | "stage"; detail: string };

export const LEVEL_LABEL: Record<Fit["level"], string> = { good: "잘 맞아요", ok: "괜찮아요", meh: "참고" };

export const petMonths = (p: Pet) => p.years * 12 + p.months;

const r1 = (v: number) => +v.toFixed(1);

/** 하루 필요 열량(kcal). 몸무게가 없으면 null */
export function dailyKcal(p: Pet): number | null {
  if (!p.weight || p.weight <= 0) return null;
  const m = petMonths(p);
  const stage = petStage(p.species, m);
  const dog = p.species === "dog";
  let f: number;
  if (stage === "puppy") f = dog ? (m < 4 ? 3 : 2) : 2.5;
  else if (stage === "senior") f = dog ? 1.4 : 1.1;
  else f = dog ? (p.neutered ? 1.6 : 1.8) : p.neutered ? 1.2 : 1.4;
  if (stage !== "puppy") {
    if (p.body === "chubby" || p.concerns.includes("weight")) f = Math.min(f, dog ? 1.2 : 1.0);
    else if (p.body === "thin") f += dog ? 0.2 : 0.1;
    if (p.activity === "high") f += dog ? 0.4 : 0.2;
    if (p.activity === "low") f -= dog ? 0.2 : 0.1;
  }
  return Math.round(70 * Math.pow(p.weight, 0.75) * f);
}

/** 한 상품이 이 아이에게 맞는지. 빼야 하면 Excluded, 아니면 Fit */
export function evaluate(p: Pet, id: string, row: RecRow): Fit | Excluded | null {
  if (!row.cat.startsWith(p.species) || !row.cat.endsWith("food")) return null;

  // 피할 원료
  if (p.avoid.length) {
    if (!row.allergens) return { id, why: "unknown", detail: "원료 정보가 없어요" };
    const hit = p.avoid.filter((a) => row.allergens!.includes(a));
    if (hit.length) return { id, why: "allergy", detail: hit.map((a) => ALLERGEN_LABEL[a]).join("·") };
  }

  const reasons: string[] = [];
  const cautions: string[] = [];
  let score = 60;
  const plus = (n: number, why: string) => {
    score += n;
    reasons.push(why);
  };
  const minus = (n: number, why: string) => {
    score -= n;
    cautions.push(why);
  };
  const stage = petStage(p.species, petMonths(p));
  const st = row.stages;

  if (p.avoid.length) reasons.push(`${josa(p.avoid.map((a) => ALLERGEN_LABEL[a]).join("·"), "이/가")} 안 들어 있어요`);

  // 연령
  if (stage === "puppy") {
    if (st.includes("puppy")) plus(15, "어린 아이용이에요");
    else if (st.includes("all")) plus(10, "전연령용이라 어린 아이도 먹을 수 있어요");
    else if (st.length) return { id, why: "stage", detail: "성견·성묘 전용이에요" };
    else minus(10, "대상 연령 정보가 없어요");
  } else if (stage === "senior") {
    if (st.includes("senior")) plus(15, "시니어용이에요");
    else if (st.includes("all")) plus(8, "전연령용이에요");
    else if (st.includes("adult")) score += 3;
    else if (st.includes("puppy")) minus(15, "어린 아이용이라 열량이 높을 수 있어요");
    else minus(5, "대상 연령 정보가 없어요");
  } else {
    if (st.includes("adult")) plus(10, p.species === "dog" ? "성견용이에요" : "성묘용이에요");
    else if (st.includes("all")) plus(8, "전연령용이에요");
    else if (st.includes("puppy")) minus(15, "어린 아이용이라 열량이 높을 수 있어요");
    else if (st.includes("senior")) score -= 5;
    else minus(5, "대상 연령 정보가 없어요");
  }

  const { protein, fat, phosphorus, calcium, omega3 } = row.dm;
  const weightMgmt = p.body === "chubby" || p.concerns.includes("weight");

  // 체형·활동량
  if (weightMgmt && /다이어트|체중|라이트|light|트림|trim|weight|과체중|비만|웨이트/i.test(row.name)) plus(10, "체중 관리용 제품이에요");
  if (weightMgmt && fat !== undefined) {
    if (fat <= 15) plus(15, `지방이 낮은 편이에요 (${r1(fat)}%)`);
    else if (fat >= 18) minus(12, `체중 관리에는 지방이 높은 편이에요 (${r1(fat)}%)`);
  }
  if (weightMgmt && row.kcal) {
    if (row.kcal <= 3500) plus(5, "칼로리가 낮은 편이에요");
    else if (row.kcal >= 4000) minus(5, "칼로리가 높은 편이에요");
  }
  if (p.body === "thin" && ((fat ?? 0) >= 16 || (row.kcal ?? 0) >= 3800)) plus(6, "열량이 넉넉한 편이에요");
  if (p.activity === "high" && protein !== undefined && protein >= 32) plus(8, `활동량에 맞게 단백질이 넉넉해요 (${r1(protein)}%)`);
  if (p.activity === "low" && !weightMgmt && fat !== undefined && fat >= 20) minus(4, "활동량에 비해 지방이 높을 수 있어요");

  // 건강 고민
  const has = (re: RegExp) => re.test(row.extras);
  if (p.concerns.includes("joint") && has(/글루코사민|콘드로이틴|콘드로이친|초록입홍합|MSM/i)) plus(10, "관절 성분이 들어 있어요 (글루코사민 등)");
  if (p.concerns.includes("skin") && ((omega3 ?? 0) >= 0.5 || has(/오메가|EPA|DHA|어유|연어 ?오일/i))) plus(8, "오메가3가 들어 있어요 (피부·털)");
  if (p.concerns.includes("digest") && has(/유산균|프로바이오|프리바이오|올리고당|FOS|치커리|비트 ?펄프|차전자/i))
    plus(8, "소화를 돕는 원료가 있어요 (유산균·식이섬유 등)");
  if (p.concerns.includes("kidney")) {
    if (phosphorus === undefined) cautions.push("인 함량 정보가 없어요");
    else if (phosphorus <= 1.0) plus(12, `인 함량이 낮은 편이에요 (${r1(phosphorus)}%)`);
    else if (phosphorus >= 1.4) minus(12, `인 함량이 높은 편이에요 (${r1(phosphorus)}%)`);
  }

  // 견종 크기 (강아지)
  if (p.species === "dog") {
    if (p.size === "small" && /소형|미니|스몰|small|mini|토이|포메|말티|치와와|푸들|요크/i.test(row.name)) plus(5, "소형견용이에요");
    if (p.size === "large" && /대형|라지|맥시|large|maxi|giant/i.test(row.name)) plus(5, "대형견용이에요");
    if (p.size === "small" && /대형|라지|맥시|large|maxi|giant/i.test(row.name)) minus(8, "대형견용이라 알갱이가 클 수 있어요");
    if (p.size === "large" && stage === "puppy") {
      if (calcium === undefined) cautions.push("대형견 퍼피는 칼슘 함량을 확인하세요");
      else if (calcium <= 1.8) plus(6, `대형견 퍼피에 맞는 칼슘 (${r1(calcium)}%)`);
      else minus(10, `대형견 퍼피에겐 칼슘이 높은 편이에요 (${r1(calcium)}%)`);
    }
  }

  const kcal = dailyKcal(p);
  return {
    id,
    row,
    score,
    level: score >= 80 ? "good" : score >= 60 ? "ok" : "meh",
    reasons,
    cautions,
    grams: kcal && row.kcal ? Math.round((kcal / row.kcal) * 1000) : null,
  };
}

/** 같은 제품을 여러 판매 링크로 등록한 경우(성분이 같음) 하나만 남긴다 */
function sameProduct(r: RecRow) {
  return `${r.brand}|${r.dm.protein}|${r.dm.fat}|${r.dm.carbs}`;
}

export function recommend(p: Pet, index: Record<string, RecRow>): { fits: Fit[]; excluded: Excluded[] } {
  const fits: Fit[] = [];
  const excluded: Excluded[] = [];
  const seenEx = new Set<string>();
  for (const [id, row] of Object.entries(index)) {
    const e = evaluate(p, id, row);
    if (!e) continue;
    if (!("why" in e)) fits.push(e);
    else if (!seenEx.has(sameProduct(row))) {
      // 같은 제품의 다른 판매 링크는 한 번만 센다
      seenEx.add(sameProduct(row));
      excluded.push(e);
    }
  }
  fits.sort((a, b) => b.score - a.score || (b.row.dm.protein ?? 0) - (a.row.dm.protein ?? 0));
  const seen = new Set<string>();
  return {
    fits: fits.filter((f) => {
      const k = sameProduct(f.row);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    }),
    excluded,
  };
}
