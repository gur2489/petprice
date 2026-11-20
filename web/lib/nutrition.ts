// 성분 정보 정리 (data/ingredients/aboutpet.json 의 원본을 비교하기 좋은 형태로 바꾼다)

export type Nutrient = "protein" | "fat" | "fiber" | "ash" | "calcium" | "phosphorus" | "moisture" | "carbs" | "omega3" | "omega6";

export const NUTRIENT_LABEL: Record<Nutrient, string> = {
  protein: "조단백질",
  fat: "조지방",
  fiber: "조섬유",
  ash: "조회분",
  calcium: "칼슘",
  phosphorus: "인",
  moisture: "수분",
  carbs: "탄수화물",
  omega3: "오메가3",
  omega6: "오메가6",
};

/** 화면에 보여 줄 순서 */
export const NUTRIENT_ORDER: Nutrient[] = ["protein", "fat", "carbs", "fiber", "ash", "calcium", "phosphorus", "omega3", "omega6", "moisture"];

const MATCH: [RegExp, Nutrient][] = [
  [/단백/, "protein"],
  [/지방/, "fat"],
  [/섬유/, "fiber"],
  [/회분/, "ash"],
  [/칼슘/, "calcium"],
  [/^인$|^인\s/, "phosphorus"],
  [/수분/, "moisture"],
  [/탄수화물/, "carbs"],
  [/오메가\s*3/, "omega3"],
  [/오메가\s*6/, "omega6"],
];

export type Ingredients = {
  /** 제품 표기 함량 (%) */
  asFed: Partial<Record<Nutrient, number>>;
  /** 수분 제외 함량 (%) — 사료끼리 비교할 때 이 값을 쓴다 */
  dryMatter: Partial<Record<Nutrient, number>>;
  other: string | null;
  /** 원료 목록 (표기 순서) */
  ingredients: string[];
  age: string | null;
  origin: string | null;
  maker: string | null;
};

type Raw = {
  missing?: boolean;
  nutrition?: Record<string, [number | null, number | null]>;
  other?: string | null;
  details?: Record<string, string>;
  origin?: string | null;
  maker?: string | null;
};

/** 괄호 안의 쉼표는 나누지 않고 원료 목록을 쪼갠다. 예: "비타민합제(비타민E,나이아신)" 는 한 원료 */
export function splitIngredients(text: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of text) {
    if (ch === "(" || ch === "[") depth++;
    if (ch === ")" || ch === "]") depth = Math.max(0, depth - 1);
    if ((ch === "," || ch === "，") && depth === 0) {
      if (cur.trim()) out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

const round = (n: number) => Math.round(n * 100) / 100;

export function normalizeIngredients(raw: Raw | undefined): Ingredients | null {
  if (!raw || raw.missing) return null;
  const asFed: Ingredients["asFed"] = {};
  const dryMatter: Ingredients["dryMatter"] = {};
  for (const [name, [fed, dm]] of Object.entries(raw.nutrition ?? {})) {
    const key = MATCH.find(([re]) => re.test(name.trim()))?.[1];
    if (!key) continue;
    if (fed !== null && asFed[key] === undefined) asFed[key] = fed;
    if (dm !== null && dryMatter[key] === undefined) dryMatter[key] = dm;
  }
  // 수분 제외 값이 없으면 표기 함량과 수분으로 계산한다
  const moisture = asFed.moisture;
  if (moisture !== undefined && moisture < 100) {
    for (const k of NUTRIENT_ORDER) {
      if (k === "moisture" || dryMatter[k] !== undefined || asFed[k] === undefined) continue;
      dryMatter[k] = round((asFed[k]! / (100 - moisture)) * 100);
    }
  }
  // 제품 표기 기준 탄수화물(추정) = 100 - 단백질 - 지방 - 섬유 - 회분 - 수분
  if (asFed.carbs === undefined) {
    const parts = [asFed.protein, asFed.fat, asFed.fiber, asFed.ash, asFed.moisture];
    if (parts.every((v) => v !== undefined)) {
      const carbs = 100 - parts.reduce((a, b) => a! + b!, 0)!;
      if (carbs >= 0) asFed.carbs = round(carbs);
    }
  }
  if (dryMatter.carbs === undefined) {
    const parts = [dryMatter.protein, dryMatter.fat, dryMatter.fiber, dryMatter.ash];
    if (parts.every((v) => v !== undefined)) {
      const carbs = 100 - parts.reduce((a, b) => a! + b!, 0)!;
      if (carbs >= 0) dryMatter.carbs = round(carbs);
    }
  }

  const d = raw.details ?? {};
  const ingredientText = d["원료구성"] ?? d["원재료"] ?? Object.entries(d).find(([k]) => k.includes("원료"))?.[1] ?? "";
  // 함량도 원료도 없으면 성분 정보가 없는 것으로 본다
  if (dryMatter.protein === undefined && asFed.protein === undefined && !ingredientText.trim()) return null;
  return {
    asFed,
    dryMatter,
    other: raw.other ?? null,
    ingredients: splitIngredients(ingredientText),
    age: d["권장 연령"] ?? d["권장연령"] ?? null,
    origin: raw.origin ?? null,
    maker: raw.maker ?? null,
  };
}

const GRAINS = /(^|[^a-z가-힣])(쌀|현미|백미|밀|소맥|옥수수|보리|귀리|오트|수수|호밀|기장)(?!가루\s*없)/;

/** 원료 목록에 곡물이 없으면 그레인프리로 본다 (참고용 추정) */
export function looksGrainFree(ing: Ingredients): boolean {
  return ing.ingredients.length > 0 && !ing.ingredients.some((x) => GRAINS.test(x));
}

export const fmtPct = (v: number | undefined) => (v === undefined ? "-" : `${+v.toFixed(2)}%`);
