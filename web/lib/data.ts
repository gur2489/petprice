// 빌드할 때 저장소의 data/products.json(쿠팡 상품 목록)을 읽는다.
//
// 상품은 모두 쿠팡 상품이다. 쿠팡 파트너스 API가 승인되기 전까지는 사용자가 만든 파트너스 링크와
// 성분표 캡처를 직접 옮겨 적은 값으로 채운다. 승인 후에는 API로 가격·이미지를 자동으로 채운다.
import fs from "node:fs";
import path from "node:path";
import { NUTRIENT_LABEL, looksGrainFree, normalizeIngredients, type Ingredients, type Nutrient } from "./nutrition";

const DATA_DIR = path.join(process.cwd(), "..", "data");

export const CATEGORIES = {
  "dog-food": { name: "강아지 사료", species: "강아지", kind: "사료" },
  "dog-supplement": { name: "강아지 영양제", species: "강아지", kind: "영양제" },
  "cat-food": { name: "고양이 사료", species: "고양이", kind: "사료" },
  "cat-supplement": { name: "고양이 영양제", species: "고양이", kind: "영양제" },
} as const;
export type CategoryKey = keyof typeof CATEGORIES;

type RawProduct = {
  id: string;
  category: CategoryKey;
  brand: string | null;
  name: string;
  /** 쿠팡 파트너스 링크 */
  link: string;
  image: string | null;
  coupangProductId: string | null;
  /** 제품 표기 함량 (%) */
  nutrition: Partial<Record<Nutrient, number>> | null;
  /** 원료 구성 문구 (표기 순서 그대로) */
  ingredients: string | null;
  age: string | null;
  origin: string | null;
  /** 기타 성분 등 메모 */
  note: string | null;
  /** 첨가제 문구 */
  additives?: string | null;
  /** 표기된 칼로리 (kcal/kg) */
  kcal?: number | null;
  /** 용량 옵션 (예: "340g / 1kg / 2kg") */
  sizes?: string | null;
  /** 쿠팡 파트너스 상품 위젯 iframe */
  widget?: Widget | null;
  /** 성분표를 다른 곳(같은 제품의 브랜드 등록 정보)에서 자동으로 가져왔으면 그 출처 */
  ingredientSource?: { site: string; id: string; name: string } | null;
};

export type Widget = { src: string; width: number; height: number };

export type Product = {
  id: string;
  name: string;
  brand: string | null;
  category: CategoryKey;
  link: string;
  image: string | null;
  ing: Ingredients | null;
  grainFree: boolean;
  additives: string | null;
  kcal: number | null;
  sizes: string | null;
  widget: Widget | null;
  /**
   * 원료 목록이 표기 순서(많이 들어간 순)인지.
   * 직접 옮겨 적은 성분표는 순서가 맞지만, 자동으로 가져온 목록은 순서가 섞여 있는 경우가 있어 순위를 보여 주지 않는다.
   */
  ingredientsOrdered: boolean;
  /** 자동으로 가져온 성분표의 출처 설명 */
  ingredientNote: string | null;
};

let cache: Product[] | null = null;

/** 모든 상품. 빌드 중 한 번만 읽는다. */
export function getProducts(): Product[] {
  if (cache) return cache;
  const file = path.join(DATA_DIR, "products.json");
  const raw: RawProduct[] = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf-8")).products : [];
  cache = raw
    .filter((r) => r.category in CATEGORIES && /^https:\/\/(link\.coupang\.com|coupa\.ng)\//.test(r.link))
    .map((r) => {
      const ing = normalizeIngredients({
        // products.json 은 영어 키(protein 등), 성분 정리기는 성분표 이름(조단백질 등)을 받는다
        nutrition: r.nutrition
          ? Object.fromEntries(
              Object.entries(r.nutrition)
                .filter(([k]) => k in NUTRIENT_LABEL)
                .map(([k, v]) => [NUTRIENT_LABEL[k as Nutrient], [v ?? null, null]]),
            )
          : undefined,
        other: r.note,
        details: r.ingredients ? { 원료구성: r.ingredients, ...(r.age ? { "권장 연령": r.age } : {}) } : r.age ? { "권장 연령": r.age } : {},
        origin: r.origin,
      });
      return {
        id: r.id,
        name: r.name,
        brand: r.brand,
        category: r.category,
        link: r.link,
        image: r.image,
        ing,
        grainFree: ing ? looksGrainFree(ing) : false,
        additives: r.additives ?? null,
        kcal: r.kcal ?? null,
        sizes: r.sizes ?? null,
        // 위젯은 쿠팡 파트너스 주소만 허용한다
        widget: r.widget && /^https:\/\/(coupa\.ng|ads-partners\.coupang\.com|link\.coupang\.com)\//.test(r.widget.src) ? r.widget : null,
        ingredientsOrdered: !r.ingredientSource,
        ingredientNote: r.ingredientSource ? "같은 제품의 브랜드 등록 성분표를 자동으로 가져왔어요." : null,
      };
    });
  return cache;
}

export function getProduct(id: string): Product | undefined {
  return getProducts().find((p) => p.id === id);
}

/** 성분표가 있는 상품을 앞으로 (등록 순서 유지) */
export function byInfo(a: Product, b: Product): number {
  return Number(!!b.ing) - Number(!!a.ing);
}

export function getCategoryProducts(category: CategoryKey): Product[] {
  return getProducts().filter((p) => p.category === category).sort(byInfo);
}

export const PAGE_SIZE = 40;

export const SORTS = {
  popular: "추천순",
  protein: "단백질 높은순",
  "low-fat": "지방 낮은순",
  "low-carb": "탄수화물 낮은순",
  "grain-free": "그레인프리",
} as const;
export type SortKey = keyof typeof SORTS;

/** 정렬·필터된 분류 상품. 성분 기준 정렬은 성분표가 있는 상품만 (수분 제외 함량으로 비교). */
export function sortedCategoryProducts(category: CategoryKey, sort: SortKey): Product[] {
  const list = getCategoryProducts(category);
  const dm = (p: Product, k: "protein" | "fat" | "carbs") => p.ing?.dryMatter[k];
  const has = (k: "protein" | "fat" | "carbs") => list.filter((p) => dm(p, k) !== undefined);
  switch (sort) {
    case "popular":
      return list;
    case "protein":
      return has("protein").sort((a, b) => dm(b, "protein")! - dm(a, "protein")!);
    case "low-fat":
      return has("fat").sort((a, b) => dm(a, "fat")! - dm(b, "fat")!);
    case "low-carb":
      return has("carbs").sort((a, b) => dm(a, "carbs")! - dm(b, "carbs")!);
    case "grain-free":
      return list.filter((p) => p.grainFree);
  }
}

/** 상품이 많은 브랜드 (인기 검색어 칩에 쓴다) */
export function topBrands(n: number): string[] {
  const count = new Map<string, number>();
  for (const p of getProducts()) if (p.brand) count.set(p.brand, (count.get(p.brand) ?? 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([b]) => b);
}

/** 성분 정보가 있는 상품 수 */
export function ingredientCoverage(): { with: number; total: number } {
  const all = getProducts();
  return { with: all.filter((p) => p.ing).length, total: all.length };
}
