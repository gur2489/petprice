// 조건별 순위 페이지 (/best/…): 사람들이 실제로 찾는 말로 묶은 상품 목록.
// 상품 데이터에서 자동으로 만들어서, 상품이 늘면 순위도 같이 채워진다.
import type { CategoryKey, Product } from "./data";
import { uniqueProducts } from "./similar";

type Species = "dog" | "cat";
const NAME: Record<Species, { animal: string; young: string; adult: string }> = {
  dog: { animal: "강아지", young: "퍼피", adult: "성견" },
  cat: { animal: "고양이", young: "키튼", adult: "성묘" },
};

export type Collection = {
  slug: string;
  species: Species;
  category: CategoryKey;
  /** 목록 카드와 순위 페이지 제목 */
  title: string;
  /** 짧은 이름 (칩) */
  short: string;
  intro: string;
  /** 이렇게 골랐어요 */
  how: string;
  /** 순위 옆에 강조할 값 */
  metric: (p: Product) => string | null;
  pick: (list: Product[]) => Product[];
  guides: string[];
};

const dm = (p: Product, k: "protein" | "fat" | "carbs") => p.ing?.dryMatter[k];
const pct = (v: number | undefined) => (v === undefined ? null : `${Math.round(v * 10) / 10}%`);
const has = (k: "protein" | "fat" | "carbs") => (p: Product) => dm(p, k) !== undefined;
const desc = (k: "protein" | "fat" | "carbs") => (a: Product, b: Product) => dm(b, k)! - dm(a, k)!;
const asc = (k: "protein" | "fat" | "carbs") => (a: Product, b: Product) => dm(a, k)! - dm(b, k)!;
const otherText = (p: Product) => `${p.ing?.other ?? ""} ${p.ing?.ingredients.join(",") ?? ""}`;

function forSpecies(s: Species): Collection[] {
  const n = NAME[s];
  const category = `${s}-food` as CategoryKey;
  return [
    {
      slug: `${s}-high-protein`,
      species: s,
      category,
      title: `단백질 높은 ${n.animal} 사료 순위`,
      short: "고단백",
      intro: `${n.animal} 사료를 수분을 뺀 기준으로 바꿔 단백질 함량이 높은 순서로 모았어요. 포장지 숫자는 수분이 섞여 있어서 건사료와 습식을 그대로 비교하면 순위가 틀어져요.`,
      how: "성분표의 조단백질을 수분 제외 함량으로 계산해 높은 순서로 정렬했어요. 같은 제품의 용량만 다른 상품은 하나만 보여 드려요.",
      metric: (p) => (dm(p, "protein") !== undefined ? `단백질 ${pct(dm(p, "protein"))}` : null),
      pick: (l) => l.filter(has("protein")).sort(desc("protein")),
      guides: ["dry-matter", "read-label"],
    },
    {
      slug: `${s}-low-carb`,
      species: s,
      category,
      title: `탄수화물 낮은 ${n.animal} 사료 순위`,
      short: "저탄수",
      intro: `성분표에는 탄수화물이 적혀 있지 않아요. 나머지 성분으로 추정한 탄수화물이 낮은 ${n.animal} 사료를 모았어요. 그레인프리라도 감자·완두콩이 많으면 탄수화물이 높을 수 있어요.`,
      how: "100에서 수분 제외 단백질·지방·조섬유·조회분을 빼서 탄수화물을 추정하고, 낮은 순서로 정렬했어요.",
      metric: (p) => (dm(p, "carbs") !== undefined ? `탄수화물 ${pct(dm(p, "carbs"))}` : null),
      pick: (l) => l.filter(has("carbs")).sort(asc("carbs")),
      guides: ["carbs", "ingredients-grain-free"],
    },
    {
      slug: `${s}-low-fat`,
      species: s,
      category,
      title: `지방 낮은 ${n.animal} 사료 순위 (체중 관리)`,
      short: "저지방",
      intro: `살이 잘 찌는 아이나 체중 관리 중인 ${n.animal}에게 많이 찾는 저지방 사료를 수분 제외 기준으로 모았어요. 지방이 낮아도 급여량이 많으면 열량이 늘어나니 하루 급여량도 함께 확인하세요.`,
      how: "성분표의 조지방을 수분 제외 함량으로 계산해 낮은 순서로 정렬했어요.",
      metric: (p) => (dm(p, "fat") !== undefined ? `지방 ${pct(dm(p, "fat"))}` : null),
      pick: (l) => l.filter(has("fat")).sort(asc("fat")),
      guides: ["feeding-amount", "dry-matter"],
    },
    {
      slug: `${s}-grain-free`,
      species: s,
      category,
      title: `그레인프리 ${n.animal} 사료 비교`,
      short: "그레인프리",
      intro: `원료 목록에 쌀·밀·옥수수·보리 같은 곡물이 없는 ${n.animal} 사료를 모아 단백질이 높은 순서로 정리했어요. 그레인프리는 '곡물이 없다'는 뜻일 뿐 탄수화물이 적다는 뜻은 아니에요.`,
      how: "원료 목록에서 곡물 이름을 찾아 없는 사료만 골랐어요 (원료 이름으로 판단한 추정이에요). 정렬은 수분 제외 단백질이 높은 순서예요.",
      metric: (p) => (dm(p, "carbs") !== undefined ? `탄수화물 ${pct(dm(p, "carbs"))}` : null),
      pick: (l) => l.filter((p) => p.grainFree && has("protein")(p)).sort(desc("protein")),
      guides: ["ingredients-grain-free", "carbs"],
    },
    {
      slug: `${s}-${s === "dog" ? "puppy" : "kitten"}`,
      species: s,
      category,
      title: `${n.young} 사료 성분 비교 (어린 ${n.animal})`,
      short: n.young,
      intro: `한 살 전 어린 ${n.animal}는 자라는 데 열량과 단백질이 더 필요해요. 권장 연령에 ${n.young}가 들어 있거나 전연령용인 사료를 모았어요.`,
      how: `성분표의 권장 연령(없으면 상품명)에서 ${n.young}·어린·전연령 표시를 찾아 골랐어요. 정렬은 수분 제외 단백질이 높은 순서예요.`,
      metric: (p) => (dm(p, "protein") !== undefined ? `단백질 ${pct(dm(p, "protein"))}` : null),
      pick: (l) => l.filter((p) => (p.stages.includes("puppy") || p.stages.includes("all")) && has("protein")(p)).sort(desc("protein")),
      guides: ["feeding-amount", "read-label"],
    },
    {
      slug: `${s}-senior`,
      species: s,
      category,
      title: `시니어 ${n.animal} 사료 성분 비교`,
      short: "시니어",
      intro: `${s === "dog" ? "7살" : "10살"} 넘은 ${n.animal}를 위한 시니어·노령 사료와 전연령 사료를 모았어요. 나이가 들면 활동량이 줄어 지방과 열량을 조금 낮게 잡는 경우가 많아요.`,
      how: "권장 연령에서 시니어·노령·전연령 표시를 찾아 골랐어요. 정렬은 수분 제외 지방이 낮은 순서예요.",
      metric: (p) => (dm(p, "fat") !== undefined ? `지방 ${pct(dm(p, "fat"))}` : null),
      pick: (l) => l.filter((p) => (p.stages.includes("senior") || p.stages.includes("all")) && has("fat")(p)).sort(asc("fat")),
      guides: ["feeding-amount", "dry-matter"],
    },
    {
      slug: `${s}-no-chicken`,
      species: s,
      category,
      title: `닭고기 없는 ${n.animal} 사료`,
      short: "닭 없는",
      intro: `닭 알레르기가 의심되거나 닭을 피하고 싶을 때 찾는 사료예요. 원료 목록에 닭고기·닭지방·계육분 같은 닭 원료가 없는 ${n.animal} 사료를 모았어요.`,
      how: "원료 목록에서 닭 관련 원료 이름을 찾아 없는 사료만 골랐어요. 원료 정보가 없는 사료는 뺐어요. 공장 혼입까지는 알 수 없으니 심한 알레르기라면 수의사와 상담하세요.",
      metric: (p) => (dm(p, "protein") !== undefined ? `단백질 ${pct(dm(p, "protein"))}` : null),
      pick: (l) => l.filter((p) => p.allergens && !p.allergens.includes("chicken") && has("protein")(p)).sort(desc("protein")),
      guides: ["ingredients-grain-free", "read-label"],
    },
    {
      slug: `${s}-joint`,
      species: s,
      category,
      title: `관절 성분 든 ${n.animal} 사료`,
      short: "관절 성분",
      intro: `글루코사민·콘드로이틴·초록입홍합처럼 관절 관리에 많이 찾는 성분이 성분표에 적힌 ${n.animal} 사료를 모았어요.`,
      how: "기타 성분과 원료 목록에서 글루코사민·콘드로이틴·초록입홍합·MSM 이름을 찾아 골랐어요. 정렬은 수분 제외 단백질이 높은 순서예요.",
      metric: (p) => {
        const m = otherText(p).match(/글루코사민\s*([\d,]+)\s*mg/);
        return m ? `글루코사민 ${m[1]}mg/kg` : "관절 성분 포함";
      },
      pick: (l) => l.filter((p) => /글루코사민|콘드로이틴|초록입홍합|MSM/i.test(otherText(p)) && has("protein")(p)).sort(desc("protein")),
      guides: ["read-label"],
    },
  ];
}

export const COLLECTIONS: Collection[] = [...forSpecies("dog"), ...forSpecies("cat")];

/** 순위 페이지를 검색에 내보낼 최소 상품 수 (너무 적으면 빈약한 페이지로 보인다) */
export const MIN_INDEXABLE = 3;

export function collectionItems(c: Collection): Product[] {
  return c.pick(uniqueProducts(c.category));
}

export function getCollection(slug: string): Collection | undefined {
  return COLLECTIONS.find((c) => c.slug === slug);
}
