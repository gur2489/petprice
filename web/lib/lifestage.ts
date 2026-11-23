// 사료의 대상 연령을 권장 연령 문구와 상품명에서 추정한다. (브라우저·빌드 공용)

export type Stage = "puppy" | "adult" | "senior" | "all";

export const STAGE_LABEL: Record<Stage, string> = { puppy: "어린 아이용", adult: "성견·성묘용", senior: "시니어용", all: "전연령용" };

/** 성분표의 권장 연령 문구를 먼저 보고, 없으면 상품명에서 찾는다 (상품명보다 성분표가 정확하다) */
export function productStages(age: string | null | undefined, name: string): Stage[] {
  const fromAge = age ? stagesIn(age) : [];
  return fromAge.length ? fromAge : stagesIn(name);
}

function stagesIn(t: string): Stage[] {
  const out = new Set<Stage>();
  if (/전연령|모든 ?연령|전 ?연령|all ?life/i.test(t)) out.add("all");
  if (/퍼피|키튼|자견|자묘|어린|junior|puppy|kitten|(?:1세|12개월) ?(?:미만|이하)/i.test(t)) out.add("puppy");
  if (/시니어|노령|노견|노묘|senior|mature|(?:7|8|10|11)세 ?이상/i.test(t)) out.add("senior");
  if (/어덜트|성견|성묘|adult|생후 ?12개월 ?이상|1세 ?이상|1 ?[~-] ?7세/i.test(t)) out.add("adult");
  return [...out];
}

/** 반려동물 나이(개월)로 생애 단계를 정한다. 강아지는 7세, 고양이는 10세부터 시니어로 본다. */
export function petStage(species: "dog" | "cat", months: number): Exclude<Stage, "all"> {
  if (months < 12) return "puppy";
  if (months >= (species === "dog" ? 84 : 120)) return "senior";
  return "adult";
}

/** 반려동물 쪽 생애 단계 이름 (강아지/고양이에 맞게) */
export function petStageName(species: "dog" | "cat", months: number): string {
  const s = petStage(species, months);
  if (s === "puppy") return species === "dog" ? "퍼피" : "키튼";
  if (s === "senior") return "시니어";
  return species === "dog" ? "성견" : "성묘";
}
