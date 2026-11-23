// 비슷한 사료 찾기와 'A vs B' 비교 페이지 목록 (빌드할 때 계산)
import { getCategoryProducts, getProducts, type CategoryKey, type Product } from "./data";

type Key = "protein" | "fat" | "carbs";
const KEYS: Key[] = ["protein", "fat", "carbs"];

/** 같은 제품을 여러 판매 링크로 등록한 경우 성분이 같다. 이 값으로 같은 제품을 묶는다. */
export function productKey(p: Product): string {
  const d = p.ing?.dryMatter;
  return `${p.brand}|${d?.protein}|${d?.fat}|${d?.carbs}`;
}

/** 분류 안에서 제품마다 대표 상품 하나만 (등록 순서상 먼저 나온 것) */
export function uniqueProducts(category: CategoryKey): Product[] {
  const seen = new Set<string>();
  return getCategoryProducts(category).filter((p) => {
    if (!p.ing || p.ing.dryMatter.protein === undefined) return false;
    const k = productKey(p);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** 이 상품과 같은 제품인 대표 상품 */
export function representative(p: Product): Product {
  return uniqueProducts(p.category).find((q) => productKey(q) === productKey(p)) ?? p;
}

export type Similar = { p: Product; distance: number; diff: Record<Key, number | null> };

/** 단백질·지방·탄수화물(수분 제외)이 가장 가까운 다른 제품 */
export function similarProducts(p: Product, n = 3): Similar[] {
  const me = p.ing?.dryMatter;
  if (!me || me.protein === undefined) return [];
  return uniqueProducts(p.category)
    .filter((q) => productKey(q) !== productKey(p))
    .map((q) => {
      const d = q.ing!.dryMatter;
      const diff = Object.fromEntries(KEYS.map((k) => [k, me[k] !== undefined && d[k] !== undefined ? d[k]! - me[k]! : null])) as Record<Key, number | null>;
      const distance = Math.sqrt(KEYS.reduce((s, k) => s + (diff[k] ?? 10) ** 2, 0));
      return { p: q, distance, diff };
    })
    .sort((a, b) => a.distance - b.distance)
    .slice(0, n);
}

// ---------- A vs B 페이지 ----------

/** 주소: /vs/아이디A-vs-아이디B/ (아이디는 사전순으로 정렬해 같은 비교가 두 주소로 나뉘지 않게) */
export function vsSlug(a: Product, b: Product): string {
  const [x, y] = [representative(a).id, representative(b).id].sort();
  return `${x}-vs-${y}`;
}

export function parseVs(slug: string): [Product, Product] | null {
  const m = slug.match(/^(\w+)-vs-(\w+)$/);
  if (!m) return null;
  const all = getProducts();
  const a = all.find((p) => p.id === m[1]);
  const b = all.find((p) => p.id === m[2]);
  return a && b ? [a, b] : null;
}

/**
 * 만들 비교 페이지: 제품마다 가장 비슷한 5개, 같은 브랜드 3개와 짝짓는다.
 * (모든 조합을 만들면 상품 수의 제곱으로 늘어나므로 사람들이 실제로 비교할 만한 짝만)
 */
export function vsPairs(): [Product, Product][] {
  const out = new Map<string, [Product, Product]>();
  for (const category of ["dog-food", "cat-food", "dog-supplement", "cat-supplement"] as CategoryKey[]) {
    const list = uniqueProducts(category);
    for (const p of list) {
      const partners = [
        ...similarProducts(p, 5).map((s) => s.p),
        ...list.filter((q) => q.brand === p.brand && productKey(q) !== productKey(p)).slice(0, 3),
      ];
      for (const q of partners) {
        const slug = vsSlug(p, q);
        if (!out.has(slug)) out.set(slug, [p, q].sort((x, y) => x.id.localeCompare(y.id)) as [Product, Product]);
      }
    }
  }
  return [...out.values()];
}

/** 이 상품이 들어간 비교 페이지 */
export function vsPairsOf(p: Product): [Product, Product][] {
  const k = productKey(p);
  return vsPairs().filter(([a, b]) => productKey(a) === k || productKey(b) === k);
}

/** 상품명을 짧게 (브랜드는 앞에 따로 쓰므로 빼고, 괄호·덤 구성 제거) */
const GENERIC = /(건식사료|습식사료|강아지|고양이|반려견용?|반려묘용?|과체중|건식|습식|사료|전연령|독|캣)(?=\s|$)/g;
export function shortName(p: Product): string {
  let s = p.name.replace(/\[[^\]]*\]|\([^)]*\)/g, " ").split("+")[0];
  if (p.brand) s = s.replace(new RegExp(p.brand.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g"), " ");
  s = s.replace(/어덜트사료/g, "어덜트").replace(GENERIC, " ");
  return s.replace(/\s+/g, " ").trim() || p.name;
}

/** 칼슘:인 비율 (둘 다 있을 때) */
export function caPRatio(p: Product): number | null {
  const d = p.ing?.dryMatter;
  return d?.calcium && d?.phosphorus ? d.calcium / d.phosphorus : null;
}
