// 빌드할 때 저장소의 data/ 폴더(수집기 결과)를 읽는다.
import fs from "node:fs";
import path from "node:path";
import { computeStats, type PricePoint, type PriceStats } from "./stats";
import { parseTotalGrams, unitPrice, type UnitPrice } from "./units";

const DATA_DIR = path.join(process.cwd(), "..", "data");

export const CATEGORIES = {
  "dog-food": { name: "강아지 사료", species: "강아지", kind: "사료" },
  "dog-supplement": { name: "강아지 영양제", species: "강아지", kind: "영양제" },
  "cat-food": { name: "고양이 사료", species: "고양이", kind: "사료" },
  "cat-supplement": { name: "고양이 영양제", species: "고양이", kind: "영양제" },
} as const;
export type CategoryKey = keyof typeof CATEGORIES;

export const SELLERS = {
  aboutpet: {
    name: "어바웃펫",
    productUrl: (id: string) => `https://aboutpet.co.kr/goods/indexGoodsDetail?goodsId=${id}`,
  },
} as const;
export type SellerKey = keyof typeof SELLERS;

export type Product = {
  /** 사이트 주소에 쓰는 ID: "{판매처}-{판매처 상품 ID}" */
  id: string;
  seller: SellerKey;
  sellerProductId: string;
  title: string;
  brand: string | null;
  category: CategoryKey;
  reviewCount: number | null;
  rating: number | null;
  listPrice: number | null;
  firstSeen: string;
  lastSeen: string;
  history: PricePoint[];
  stats: PriceStats;
  grams: number | null;
  unit: UnitPrice | null;
  /** 정가 대비 할인율(%) */
  discount: number;
  /** 화면용 상품명 (홍보 문구 제거) */
  name: string;
  /** 옵션 상품 여부. 가격은 가장 싼 옵션 기준 */
  isOption: boolean;
  /** 쇼핑몰 썸네일 주소 (복사하지 않고 원본 주소로 표시) */
  image: string | null;
};

type CatalogEntry = {
  title: string;
  brand: string | null;
  category: CategoryKey;
  review_count: number | null;
  rating: number | null;
  image?: string | null;
  first_seen: string;
  last_seen: string;
};

let cache: Product[] | null = null;

const NOT_A_PRODUCT = /아이스팩|드라이아이스|보냉|^\s*\(옵션\)/;

/** 홈 화면 추천에서 뺄 상품 (샘플, 체험팩, 칫솔 등 사료·영양제가 아닌 것) */
export const NOT_FOR_PICKS = /샘플|체험|증정|칫솔|치약|사은품/;

/** 화면에 보여 줄 상품명. [최대2만원쿠폰] 같은 홍보 문구는 떼고, [유통기한]·[N개세트]처럼 정보가 되는 표시는 남긴다. */
export function displayTitle(title: string): string {
  return title
    .replace(/\[[^\]]*(쿠폰|특가|단독|할인|세일|이벤트|SALE|%)[^\]]*\]\s*/gi, "")
    .trim();
}

/** 여러 용량·맛 중에서 고르는 상품. 표시 가격은 가장 싼 옵션 기준이다. */
export function isOptionProduct(title: string): boolean {
  return /모아보기|골라담기|택\s*1|\d+\s*종\s*모음|BEST|\([^)]*\d[^)]*[,/][^)]*\)/.test(title);
}

function readPrices(): Map<string, { points: PricePoint[]; listPrice: number | null }> {
  const dir = path.join(DATA_DIR, "prices");
  const out = new Map<string, { points: PricePoint[]; listPrice: number | null }>();
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".csv")).sort()) {
    const lines = fs.readFileSync(path.join(dir, file), "utf-8").trim().split("\n");
    const header = lines[0].split(",");
    const col = (name: string) => header.indexOf(name);
    const [iDate, iSeller, iId, iPrice, iList, iSold] = [
      col("date"), col("seller"), col("product_id"), col("price"), col("list_price"), col("sold_out"),
    ];
    for (const line of lines.slice(1)) {
      const c = line.split(",");
      const key = `${c[iSeller]}-${c[iId]}`;
      const entry = out.get(key) ?? { points: [], listPrice: null };
      entry.points.push({ date: c[iDate], price: Number(c[iPrice]), soldOut: c[iSold] === "1" });
      entry.listPrice = c[iList] ? Number(c[iList]) : null;
      out.set(key, entry);
    }
  }
  for (const e of out.values()) e.points.sort((a, b) => a.date.localeCompare(b.date));
  return out;
}

/** 모든 상품. 빌드 중 한 번만 읽는다. */
export function getProducts(): Product[] {
  if (cache) return cache;
  const prices = readPrices();
  const products: Product[] = [];
  for (const seller of Object.keys(SELLERS) as SellerKey[]) {
    const file = path.join(DATA_DIR, "catalog", `${seller}.json`);
    if (!fs.existsSync(file)) continue;
    const catalog: Record<string, CatalogEntry> = JSON.parse(fs.readFileSync(file, "utf-8"));
    for (const [sid, c] of Object.entries(catalog)) {
      const id = `${seller}-${sid}`;
      const p = prices.get(id);
      if (!p || !p.points.length || !(c.category in CATEGORIES)) continue;
      // 사료·영양제 카테고리에 섞여 있는 배송용 부자재·추가 옵션은 뺀다
      if (NOT_A_PRODUCT.test(c.title)) continue;
      const stats = computeStats(p.points);
      const grams = parseTotalGrams(c.title);
      const price = stats.current.price;
      products.push({
        id,
        seller,
        sellerProductId: sid,
        title: c.title,
        brand: c.brand,
        category: c.category,
        reviewCount: c.review_count,
        rating: c.rating,
        listPrice: p.listPrice,
        firstSeen: c.first_seen,
        lastSeen: c.last_seen,
        history: p.points,
        stats,
        grams,
        unit: unitPrice(price, grams),
        discount: p.listPrice && p.listPrice > price ? Math.round((1 - price / p.listPrice) * 100) : 0,
        name: displayTitle(c.title),
        isOption: isOptionProduct(c.title),
        image: c.image ?? null,
      });
    }
  }
  cache = products;
  return products;
}

export function getProduct(id: string): Product | undefined {
  return getProducts().find((p) => p.id === id);
}

/** 인기순(리뷰 많은 순), 품절은 뒤로 */
export function byPopularity(a: Product, b: Product): number {
  if (a.stats.current.soldOut !== b.stats.current.soldOut) return a.stats.current.soldOut ? 1 : -1;
  return (b.reviewCount ?? 0) - (a.reviewCount ?? 0);
}

export function getCategoryProducts(category: CategoryKey): Product[] {
  return getProducts().filter((p) => p.category === category).sort(byPopularity);
}

/** 가장 최근 수집일 */
export function lastUpdated(): string {
  return getProducts().reduce((max, p) => (p.stats.current.date > max ? p.stats.current.date : max), "");
}

export const PAGE_SIZE = 40;

export const SORTS = {
  popular: "인기순",
  discount: "할인율순",
  unit: "kg당 가격순",
  price: "낮은 가격순",
} as const;
export type SortKey = keyof typeof SORTS;

/** 정렬된 분류 상품. 품절은 항상 뒤로. kg당 가격순은 용량을 아는 상품만. */
export function sortedCategoryProducts(category: CategoryKey, sort: SortKey): Product[] {
  const list = getCategoryProducts(category);
  const soldLast = (a: Product, b: Product) => Number(a.stats.current.soldOut) - Number(b.stats.current.soldOut);
  switch (sort) {
    case "popular":
      return list;
    case "discount":
      return [...list].sort((a, b) => soldLast(a, b) || b.discount - a.discount || byPopularity(a, b));
    case "unit":
      return list.filter((p) => p.unit).sort((a, b) => soldLast(a, b) || a.unit!.per100g - b.unit!.per100g);
    case "price":
      return [...list].sort((a, b) => soldLast(a, b) || a.stats.current.price - b.stats.current.price);
  }
}

/** 리뷰 수 합계가 큰 브랜드 (인기 검색어 칩에 쓴다) */
export function topBrands(n: number): string[] {
  const score = new Map<string, number>();
  for (const p of getProducts()) {
    if (!p.brand) continue;
    score.set(p.brand, (score.get(p.brand) ?? 0) + (p.reviewCount ?? 0));
  }
  return [...score.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([b]) => b);
}
