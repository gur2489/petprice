// 브랜드 페이지 (/brand/…)
import { CATEGORIES, getProducts, type CategoryKey, type Product } from "./data";
import { productKey } from "./similar";

/** 브랜드 주소 (영문). 목록에 없는 브랜드는 이름을 그대로 주소로 쓴다. */
const SLUG: Record<string, string> = {
  오리젠: "orijen",
  아카나: "acana",
  로얄캐닌: "royal-canin",
  힐스: "hills",
  "힐스 사이언스다이어트": "hills",
  퓨리나: "purina",
  "퓨리나 프로플랜": "purina",
  나우: "now-fresh",
  "나우 프레쉬": "now-fresh",
  지위픽: "ziwi-peak",
  ANF: "anf",
  하림펫푸드: "harim",
  "더리얼": "the-real",
  내추럴코어: "natural-core",
  웰니스: "wellness",
  "웰니스 코어": "wellness",
  카나간: "canagan",
  오픈팜: "open-farm",
  인스팅트: "instinct",
  블루버팔로: "blue-buffalo",
  토우: "taste-of-the-wild",
  "테이스트 오브 더 와일드": "taste-of-the-wild",
  뉴트로: "nutro",
  이즈칸: "iskhan",
  네츄럴발란스: "natural-balance",
  내추럴발란스: "natural-balance",
  피니카: "finica",
  하이포닉: "hyponic",
  보레알: "boreal",
  "고 솔루션": "go-solutions",
  GO: "go-solutions",
  아보덤: "avoderm",
  시저: "cesar",
  위스카스: "whiskas",
  템테이션: "temptations",
};

export function brandSlug(brand: string): string {
  // 주소에 쓸 수 없거나 문제를 일으키는 문자(& / ? # ' 등)는 '-'로 (2026-12-01: 'MILA&LOUIS'의 &가 사이트맵 XML을 깨뜨려 구글이 읽지 못함)
  return SLUG[brand] ?? brand.trim().toLowerCase().replace(/[^0-9a-z가-힣ㄱ-ㅎㅏ-ㅣ._-]+/g, "-").replace(/-{2,}/g, "-").replace(/^-|-$/g, "");
}

export type BrandInfo = {
  slug: string;
  name: string;
  products: Product[];
  /** 같은 제품(용량만 다른 상품)을 하나로 친 개수 */
  formulas: number;
  avg: { protein: number | null; fat: number | null; carbs: number | null };
  grainFree: number;
  origins: string[];
  categories: CategoryKey[];
};

const avg = (v: (number | undefined)[]) => {
  const n = v.filter((x): x is number => x !== undefined);
  return n.length ? Math.round((n.reduce((a, b) => a + b, 0) / n.length) * 10) / 10 : null;
};

let cache: BrandInfo[] | null = null;

export function getBrands(): BrandInfo[] {
  if (cache) return cache;
  const by = new Map<string, Product[]>();
  for (const p of getProducts()) {
    if (!p.brand) continue;
    const slug = brandSlug(p.brand);
    by.set(slug, [...(by.get(slug) ?? []), p]);
  }
  cache = [...by.entries()]
    .map(([slug, products]) => {
      // 대표 이름: 가장 많이 쓰인 표기
      const names = new Map<string, number>();
      for (const p of products) names.set(p.brand!, (names.get(p.brand!) ?? 0) + 1);
      const name = [...names.entries()].sort((a, b) => b[1] - a[1])[0][0];
      const uniq = [...new Map(products.filter((p) => p.ing?.dryMatter.protein !== undefined).map((p) => [productKey(p), p])).values()];
      return {
        slug,
        name,
        products,
        formulas: uniq.length,
        avg: {
          protein: avg(uniq.map((p) => p.ing!.dryMatter.protein)),
          fat: avg(uniq.map((p) => p.ing!.dryMatter.fat)),
          carbs: avg(uniq.map((p) => p.ing!.dryMatter.carbs)),
        },
        grainFree: uniq.filter((p) => p.grainFree).length,
        origins: [...new Set(products.map((p) => p.ing?.origin).filter((o): o is string => !!o))],
        categories: (Object.keys(CATEGORIES) as CategoryKey[]).filter((k) => products.some((p) => p.category === k)),
      };
    })
    .sort((a, b) => b.products.length - a.products.length);
  return cache;
}

export function getBrand(slug: string): BrandInfo | undefined {
  return getBrands().find((b) => b.slug === slug);
}
