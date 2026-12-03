// 빌드할 때 저장소의 data/products.json(쿠팡 상품 목록)을 읽는다.
//
// 상품은 모두 쿠팡 상품이다. 쿠팡 파트너스 API가 승인되기 전까지는 사용자가 만든 파트너스 링크와
// 성분표 캡처를 직접 옮겨 적은 값으로 채운다. 승인 후에는 API로 가격·이미지를 자동으로 채운다.
import fs from "node:fs";
import path from "node:path";
import { NUTRIENT_LABEL, looksGrainFree, normalizeIngredients, splitIngredients, type Ingredients, type Nutrient } from "./nutrition";
import { getPriceSummary, hasAnyPrice, type PriceSummary } from "./prices";
import { findAllergens, type AllergenKey } from "./allergens";
import { productStages, type Stage } from "./lifestage";
import { foodEnergy, type Energy } from "./energy";
import { ingredientProblem, nutritionProblem } from "./validate";
import { findPriceOutliers } from "./price-guard";

const DATA_DIR = path.join(process.cwd(), "..", "data");

export const CATEGORIES = {
  "dog-food": { name: "강아지 사료", species: "강아지", kind: "사료" },
  "dog-supplement": { name: "강아지 영양제", species: "강아지", kind: "영양제" },
  "cat-food": { name: "고양이 사료", species: "고양이", kind: "사료" },
  "cat-supplement": { name: "고양이 영양제", species: "고양이", kind: "영양제" },
  "dog-treat": { name: "강아지 간식", species: "강아지", kind: "간식" },
  "cat-treat": { name: "고양이 간식", species: "고양이", kind: "간식" },
  "dog-goods": { name: "강아지 용품", species: "강아지", kind: "용품" },
  "cat-goods": { name: "고양이 용품", species: "고양이", kind: "용품" },
} as const;
export type CategoryKey = keyof typeof CATEGORIES;

/** 분류의 종류: 사료·영양제·간식은 성분을, 용품은 가격만 비교한다 */
export type CategoryKind = "food" | "supplement" | "treat" | "goods";
export function categoryKind(category: string): CategoryKind {
  return category.endsWith("supplement") ? "supplement" : category.endsWith("treat") ? "treat" : category.endsWith("goods") ? "goods" : "food";
}
/** 용품: 성분표가 없고 가격만 비교한다 */
export const isGoods = (category: string) => categoryKind(category) === "goods";

type RawProduct = {
  /** 쿠팡에서 찾지 못해 숨긴 상품 (tools/lifecycle.py 가 매일 관리) */
  inactive?: { since: string; reason?: string; manual?: boolean } | null;
  id: string;
  category: CategoryKey;
  brand: string | null;
  name: string;
  /** 쿠팡 파트너스 링크 */
  link: string;
  image: string | null;
  /** 가격 수집기가 연결한 쿠팡 옵션 (tools/collect_prices.py) */
  coupang?: {
    productId: string;
    itemId?: string | null;
    vendorItemId?: string | null;
    name?: string | null;
    grams?: number | null;
    gramsSource?: string | null;
    linkedBy?: string | null;
    linkedAt?: string | null;
  } | null;
  /** 관리자 메모 (관리자 페이지에서만 보인다) */
  adminNote?: string | null;
  /** 관리자가 '이 가격 맞음'으로 확인한 가격 (가격 이상 검사에서 그 가격만 통과) */
  priceOk?: number | null;
  /** 성분 출처가 같은 제품인지 확실하지 않아 관리자 확인 전까지 성분을 보여 주지 않는 이유 */
  ingredientHold?: string | null;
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
  ingredientSource?: { site: string; id?: string; url?: string; name: string; ordered?: boolean } | null;
  /** 수분 제외 기준 성분 (공식 사이트가 평균값을 수분 제외로만 공개할 때, 예: 힐스) */
  nutritionDm?: Partial<Record<Nutrient, number>> | null;
  /** 성분 수치를 가져온 공식 사이트 */
  nutritionSource?: { site: string; url: string; name: string; lang?: string } | null;
  /** 영어 원재료 (화면에는 보이지 않고 알레르기 원료 감지에만 쓴다) */
  ingredientsEn?: string | null;
};

/** 공식 출처 사이트 이름 */
const OFFICIAL: Record<string, string> = {
  "www.hillspet.co.kr": "힐스 공식 홈페이지",
  "apac.orijenpetfoods.com": "오리젠 공식 홈페이지(아시아·태평양)",
  "apac.acana.com": "아카나 공식 홈페이지(아시아·태평양)",
  "www.royalcanin.com": "로얄캐닌 코리아 공식 홈페이지",
  "www.harimpetfood.com": "하림펫푸드 공식몰",
  "www.naturalcore.co.kr": "네츄럴코어 공식몰",
  "nowfresh.com": "나우 공식 홈페이지(해외)",
  "brit.pet": "브릿 공식 홈페이지(체코 본사)",
  "wooriwa.com": "우리와(제조사) 공식 홈페이지",
};
/** 해외 공식 홈페이지: 국내에서 파는 제품과 성분이 다를 수 있다 (2026-11-26 결정: 쓰되 알린다) */
const FOREIGN = new Set(["apac.orijenpetfoods.com", "apac.acana.com", "nowfresh.com", "brit.pet"]);

function sourceNote(r: RawProduct): string | null {
  const parts: string[] = [];
  const ns = r.nutritionSource;
  const is = r.ingredientSource;
  // 어바웃펫 상품 설명 이미지의 등록성분량 표를 옮겨 적은 값 (2026-12-03, tools/image_nutrition.py)
  if (ns?.site === "aboutpet-image")
    parts.push(`성분 수치${is?.site === ns.site ? "와 원재료" : ""}는 어바웃펫 상품 설명 이미지에 있는 표시사항을 옮겨 적었어요.`);
  else if (ns) parts.push(`성분 수치는 ${OFFICIAL[ns.site] ?? ns.site}에서 가져왔어요${r.nutritionDm ? " (수분을 뺀 평균값)" : ""}.`);
  // 로얄캐닌 코리아 페이지 중 한글 보증 성분이 없고 영문 값만 있는 경우 (2026-12-02)
  if (ns?.lang === "en") parts.push("공식 홈페이지에 영문으로 적힌 값이라 국내 포장지 표기와 다를 수 있어요.");
  if (is && is.site !== ns?.site) parts.push(is.site === "aboutpet" ? "원재료는 같은 제품의 브랜드 등록 성분표를 자동으로 가져왔어요." : `원재료는 ${OFFICIAL[is.site] ?? is.site}에서 가져왔어요.`);
  else if (is && !ns) parts.push("같은 제품의 브랜드 등록 성분표를 자동으로 가져왔어요.");
  if ((ns && FOREIGN.has(ns.site)) || (is && FOREIGN.has(is.site))) parts.push("해외 공식 홈페이지 값이라 국내에서 파는 제품과 다를 수 있어요.");
  return parts.length ? parts.join(" ") : null;
}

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
  /** 열량: 표기값, 없으면 보증성분으로 계산한 값 (calculated) */
  energy: Energy | null;
  /** 성분 수치를 자동 검사에서 보류했으면 그 이유 (화면에는 수치를 보여 주지 않는다) */
  held: string | null;
  /** 쿠팡 연결 방식·날짜, 용량 출처 (관리자 페이지용) */
  admin: { linkedBy: string | null; linkedAt: string | null; gramsSource: string | null; note: string | null };
  /** 쿠팡 상품·옵션 번호 (관리자 용량 확인용) */
  coupangIds: { productId: string; itemId: string | null; vendorItemId: string | null } | null;
  sizes: string | null;
  widget: Widget | null;
  /**
   * 원료 목록이 표기 순서(많이 들어간 순)인지.
   * 직접 옮겨 적은 성분표는 순서가 맞지만, 자동으로 가져온 목록은 순서가 섞여 있는 경우가 있어 순위를 보여 주지 않는다.
   */
  ingredientsOrdered: boolean;
  /** 자동으로 가져온 성분표의 출처 설명 */
  ingredientNote: string | null;
  /** 쿠팡 API로 기록한 가격 요약 (키 등록 전이나 기록이 없거나, 가격 이상으로 보류했으면 null) */
  price: PriceSummary | null;
  /** 가격이 같은 분류 보통 수준과 너무 달라 화면에서 뺐으면 그 이유와 원래 가격 (관리자 페이지용, lib/price-guard.ts) */
  priceHeld: { reason: string; price: number } | null;
  /** 관리자가 '이 가격 맞음'으로 확인한 가격 */
  priceOk: number | null;
  /** 원료 목록에 든 알레르기 주의 원료 (원료 정보가 없으면 null) */
  allergens: AllergenKey[] | null;
  /** 대상 연령 (권장 연령 문구·상품명에서 추정) */
  stages: Stage[];
  /** 쿠팡에서 찾지 못해 숨긴 상품이면 그 날짜·이유 (목록·검색·비교에서 빠지고 상품 페이지만 안내와 함께 남는다) */
  inactive: { since: string; reason?: string; manual?: boolean } | null;
  /**
   * 같은 제품(용량·판매처만 다른 쿠팡 상품) 묶음에서 이 상품이 대표가 아니면 대표 상품 id.
   * 목록·검색·비교에는 대표만 나오고, 나머지는 상품 페이지만 남아 대표 페이지를 원본(canonical)으로 가리킨다.
   */
  representative: string | null;
  /** 같은 제품의 다른 용량·판매처 (대표·나머지 모두에 채운다) */
  variants: { id: string; name: string; price: number | null; unit: string | null; rocket: boolean }[];
};

let cache: Product[] | null = null;
let all: Product[] | null = null;

/**
 * 화면에 보일 상품명 정리: 쿠팡 판매자가 붙인 가게 이름·배송 문구를 뺀다 (용량·개수는 남긴다).
 * 예: "(강아지왕국)로얄캐닌 미디엄 퍼피 강아지사료" → "로얄캐닌 미디엄 퍼피 강아지사료"
 */
export function cleanName(name: string, brand?: string | null): string {
  let n = name;
  // 맨 앞 [가게]·(가게) 꼬리표는 뺀다. 다만 괄호 안이 브랜드면 브랜드 이름은 남긴다 ("[로얄캐닌] 키튼" → "로얄캐닌 키튼")
  const head = n.match(/^\s*[[(]([^\])]{1,12})[\])]\s*/);
  if (head) {
    const rest = n.slice(head[0].length);
    const flat = (x: string) => x.replace(/\s/g, "");
    const isBrand = !!brand && flat(head[1]) === flat(brand);
    n = isBrand && !flat(rest).startsWith(flat(brand!)) ? `${brand} ${rest}` : rest;
  }
  return n
    .replace(/빠른\s*배송|당일\s*(?:발송|출고)|무료\s*배송|정품\s*보장|정품|공식\s*판매|판매자\s*확인\s*필수/g, " ")
    .replace(/\s*\/\s*(?:강아지|애견|고양이|애묘)사료.*$/, "") // "…3kg /강아지사료" 같은 꼬리 설명
    .replace(/\s{2,}/g, " ")
    .trim();
}

/** 같은 제품인지 판단하는 열쇠: 같은 공식 제품 페이지, 또는 어바웃펫의 같은 제품(용량만 다름)에서 성분을 가져온 경우만 */
function groupKey(r: RawProduct): string | null {
  if (r.nutritionSource?.url) return `off:${r.nutritionSource.url}`;
  const s = r.ingredientSource;
  if (s?.site === "aboutpet" && s.name) {
    const base = s.name
      .replace(/\[[^\]]*\]|\([^)]*\)/g, " ")
      .replace(/\d+(?:\.\d+)?\s*(?:kg|g|ml|개입|개|p)\b/gi, " ")
      .replace(/모아보기|리뉴얼|단독|특가|정품|신제품|NEW|최대\S*쿠폰|\d+%쿠폰/gi, " ")
      .replace(/[\s/,·]+/g, "")
      .toLowerCase();
    return `ab:${base}`;
  }
  return null;
}

/** 같은 제품 묶기: 대표는 100g당 가장 싼 상품(없으면 판매가가 싼 상품, 그다음 먼저 등록된 상품) */
function groupVariants(list: (Product & { groupKey?: string | null })[]) {
  const groups = new Map<string, (Product & { groupKey?: string | null })[]>();
  for (const p of list) {
    if (p.inactive || !p.groupKey) continue;
    groups.set(p.groupKey, [...(groups.get(p.groupKey) ?? []), p]);
  }
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    const order = [...g].sort(
      (a, b) =>
        (a.price?.unit?.per100g ?? Infinity) - (b.price?.unit?.per100g ?? Infinity) ||
        (a.price?.current ?? Infinity) - (b.price?.current ?? Infinity),
    );
    const rep = order[0];
    const info = order.map((p) => ({
      id: p.id,
      name: p.name,
      price: p.price?.current ?? null,
      unit: p.price?.unit ? `${p.price.unit.label} ${p.price.unit.value.toLocaleString("ko-KR")}원` : null,
      rocket: !!p.price?.rocket,
    }));
    for (const p of g) {
      p.representative = p.id === rep.id ? null : rep.id;
      p.variants = info.filter((v) => v.id !== p.id);
    }
  }
}

/** 판매 중인 상품 (같은 제품은 대표 하나만). 목록·검색·비교·랭킹·사이트맵이 쓴다. 빌드 중 한 번만 읽는다. */
export function getProducts(): Product[] {
  if (cache) return cache;
  cache = loadAll().filter((p) => !p.inactive && !p.representative);
  return cache;
}

/** 판매 중인 모든 상품 (같은 제품의 다른 용량·판매처 포함): 상품 페이지를 만들 때 쓴다 */
export function getAllActiveProducts(): Product[] {
  return loadAll().filter((p) => !p.inactive);
}

/** 숨긴 상품 (상품 페이지에 '지금 판매하지 않아요' 안내만 남긴다) */
export function getInactiveProducts(): Product[] {
  return loadAll().filter((p) => p.inactive);
}

function loadAll(): Product[] {
  if (all) return all;
  const file = path.join(DATA_DIR, "products.json");
  const raw: RawProduct[] = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf-8")).products : [];
  all = raw
    .filter((r) => r.category in CATEGORIES && /^https:\/\/(link\.coupang\.com|coupa\.ng)\//.test(r.link))
    .map((r0) => {
      // 말이 안 되는 성분 수치는 보류한다 (lib/validate.ts). 원재료 목록은 그대로 둔다.
      const mismatch = r0.ingredientHold ? `같은 제품인지 확인 필요: ${r0.ingredientHold}` : ingredientProblem(r0.name, r0.ingredients);
      const held = mismatch ?? nutritionProblem(r0.name, r0.category, r0.nutrition, r0.kcal);
      if (held) console.warn(`[성분 보류] ${r0.id} ${r0.name}: ${held}`);
      // 주원료가 안 맞으면 원재료까지, 수치만 이상하면 수치만 보류한다
      const r = mismatch
        ? { ...r0, nutrition: null, nutritionDm: null, kcal: null, ingredients: null, ingredientsEn: null, age: null, origin: null, note: null }
        : held
          ? { ...r0, nutrition: null, nutritionDm: null, kcal: null }
          : r0;
      const ing = normalizeIngredients({
        // products.json 은 영어 키(protein 등), 성분 정리기는 성분표 이름(조단백질 등)을 받는다
        // 포장 표기 값은 [표기, -], 수분 제외로만 공개된 값은 [-, 수분 제외]
        nutrition:
          r.nutrition || r.nutritionDm
            ? Object.fromEntries(
                (Object.keys(NUTRIENT_LABEL) as Nutrient[])
                  .filter((k) => r.nutrition?.[k] != null || r.nutritionDm?.[k] != null)
                  .map((k) => [NUTRIENT_LABEL[k], [r.nutrition?.[k] ?? null, r.nutritionDm?.[k] ?? null]]),
              )
            : undefined,
        other: r.note,
        details: r.ingredients ? { 원료구성: r.ingredients, ...(r.age ? { "권장 연령": r.age } : {}) } : r.age ? { "권장 연령": r.age } : {},
        origin: r.origin,
      });
      return {
        id: r.id,
        name: cleanName(r.name, r.brand),
        brand: r.brand,
        category: r.category,
        link: r.link,
        image: r.image,
        ing,
        grainFree: ing ? looksGrainFree(ing) : false,
        additives: r.additives ?? null,
        kcal: r.kcal ?? null,
        energy: foodEnergy(ing?.asFed, r.kcal),
        held,
        inactive: r.inactive ?? null,
        representative: null,
        variants: [],
        groupKey: groupKey(r),
        sizes: r.sizes ?? null,
        // 위젯은 쿠팡 파트너스 주소만 허용한다
        widget: r.widget && /^https:\/\/(coupa\.ng|ads-partners\.coupang\.com|link\.coupang\.com)\//.test(r.widget.src) ? r.widget : null,
        // 직접 옮겨 적었거나 공식 홈페이지 원재료면 표기 순서를 믿는다
        ingredientsOrdered: !r.ingredientSource || r.ingredientSource.ordered === true,
        ingredientNote: sourceNote(r),
        // 용량은 쿠팡 옵션 이름(예: "…, 6kg, 1개")에서 먼저 찾는다
        // 용량 단위 가격: 사료·간식은 100g당, 영양제는 1g당, 용품은 단위가 제각각(매·개·L)이라 계산하지 않는다
        // 옵션만 연결되고 링크는 예전 것인 상품(auto)은 링크가 다른 용량 화면으로 열릴 수 있어 가격을 보여 주지 않는다
        // (다음 수집이 그 옵션으로 링크를 다시 만들면 보인다. 2026-11-30 로얄캐닌 포메라니안 26,000원 / 쿠팡 44,500원)
        price:
          r.coupang?.linkedBy === "auto"
            ? null
            : getPriceSummary(
                r.id,
                // 관리자가 직접 넣은 총 중량은 그대로 믿는다 (옵션명 용량과 비교하지 않음)
                isGoods(r.category) || r.coupang?.gramsSource === "admin" ? [] : [r.coupang?.name, r.name],
                isGoods(r.category) ? null : r.coupang?.grams,
                r.category.endsWith("supplement"),
                r.coupang?.linkedAt,
              ),
        priceHeld: null,
        priceOk: r.priceOk ?? null,
        admin: {
          linkedBy: r.coupang?.linkedBy ?? null,
          linkedAt: r.coupang?.linkedAt ?? null,
          gramsSource: r.coupang?.gramsSource ?? null,
          note: r.adminNote ?? null,
        },
        coupangIds: r.coupang?.productId ? { productId: String(r.coupang.productId), itemId: r.coupang.itemId ? String(r.coupang.itemId) : null, vendorItemId: r.coupang.vendorItemId ? String(r.coupang.vendorItemId) : null } : null,
        allergens: findAllergens(ing?.ingredients.length ? ing.ingredients : r.ingredientsEn ? splitIngredients(r.ingredientsEn) : null),
        stages: productStages(ing?.age ?? r.age, r.name),
      };
    });
  // 가격 이상: 판매 중인 상품끼리 분류별로 비교해, 너무 비싸거나 싼 가격은 관리자가 확인할 때까지 보여 주지 않는다
  const odd = findPriceOutliers(all.filter((p) => !p.inactive));
  for (const p of all) {
    const reason = odd.get(p.id);
    if (reason && p.price) {
      console.warn(`[가격 보류] ${p.id} ${p.name}: ${reason}`);
      p.priceHeld = { reason, price: p.price.current };
      p.price = null;
    }
  }
  groupVariants(all);
  return all;
}

export function getProduct(id: string): Product | undefined {
  return getAllActiveProducts().find((p) => p.id === id);
}

/** 정보가 많은 상품을 앞으로 (수분 제외 비교 가능 > 성분표만 있음 > 없음, 같은 단계는 등록 순서 유지) */
const infoLevel = (p: Product) => (p.ing?.dryMatter.protein !== undefined ? 2 : p.ing ? 1 : 0);
export function byInfo(a: Product, b: Product): number {
  return infoLevel(b) - infoLevel(a);
}

export function getCategoryProducts(category: CategoryKey): Product[] {
  return getProducts().filter((p) => p.category === category).sort(byInfo);
}

export const PAGE_SIZE = 40;

export const SORT_LABEL = {
  popular: "추천순",
  "low-price": "가격 낮은순",
  "unit-price": "100g당 가격순",
  protein: "단백질 높은순",
  "low-fat": "지방 낮은순",
  "low-carb": "탄수화물 낮은순",
  "grain-free": "그레인프리",
} as const;
export type SortKey = keyof typeof SORT_LABEL;

/** 정렬 이름 (영양제는 단위 가격을 1g당으로 쓴다) */
export function sortLabel(sort: SortKey, category: CategoryKey): string {
  if (sort === "unit-price" && category.endsWith("supplement")) return "1g당 가격순";
  return SORT_LABEL[sort];
}

const PRICE_SORTS: SortKey[] = ["low-price", "unit-price"];

/** 보여 줄 정렬. 가격 정렬은 가격 기록이 생긴 뒤에만 나타난다. */
export const SORT_KEYS: SortKey[] = (Object.keys(SORT_LABEL) as SortKey[]).filter((k) => hasAnyPrice() || !PRICE_SORTS.includes(k));

/** 분류마다 쓸 수 있는 정렬: 용품은 성분이 없어 가격순만, 간식은 탄수화물·그레인프리 정렬을 빼고 */
export function sortKeysFor(category: CategoryKey): SortKey[] {
  const kind = categoryKind(category);
  const keys =
    kind === "goods" ? SORT_KEYS.filter((k) => k === "popular" || k === "low-price") : kind === "treat" ? SORT_KEYS.filter((k) => k !== "low-carb" && k !== "grain-free") : SORT_KEYS;
  // 상품이 하나도 없는 정렬은 빼고 보인다 (2026-12-01: 영양제는 성분표가 없어 단백질·지방·탄수화물 정렬이 빈 화면이었다)
  return keys.filter((k) => k === "popular" || sortedCategoryProducts(category, k).length > 0);
}

/** 성분 수치(단백질 등)가 하나라도 있는 상품 */
export const hasNutrients = (p: Product) => p.ing?.asFed.protein !== undefined || p.ing?.dryMatter.protein !== undefined;

/**
 * 사료 목록에 보이는 상품: 성분 수치가 있는 상품만 (2026-12-02 사용자 결정).
 * 성분 수치를 아직 못 구한 사료는 목록 아래 "성분 정보 없는 사료" 페이지로 따로 모은다 (unlistedFoods).
 * 상품 페이지·검색·브랜드 페이지·가격 알림에는 그대로 있다. 간식·영양제·용품은 그대로.
 */
function listedProducts(category: CategoryKey): Product[] {
  const list = getCategoryProducts(category);
  return categoryKind(category) === "food" ? list.filter(hasNutrients) : list;
}

/** 사료 목록에서 뺀 '성분 정보 없는 사료' (가격이 있는 상품 먼저) */
export function unlistedFoods(category: CategoryKey): Product[] {
  if (categoryKind(category) !== "food") return [];
  return getCategoryProducts(category)
    .filter((p) => !hasNutrients(p))
    .sort((a, b) => Number(!!b.price) - Number(!!a.price));
}

/** 정렬·필터된 분류 상품. 성분 기준 정렬은 성분표가 있는 상품만 (수분 제외 함량으로 비교). */
export function sortedCategoryProducts(category: CategoryKey, sort: SortKey): Product[] {
  const list = listedProducts(category);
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
    case "low-price":
      return list.filter((p) => p.price).sort((a, b) => a.price!.current - b.price!.current);
    case "unit-price":
      return list.filter((p) => p.price?.unit).sort((a, b) => a.price!.unit!.per100g - b.price!.unit!.per100g);
  }
}

/** 상품이 많은 브랜드 (인기 검색어 칩에 쓴다) */
export function topBrands(n: number): string[] {
  const count = new Map<string, number>();
  for (const p of getProducts()) if (p.brand) count.set(p.brand, (count.get(p.brand) ?? 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([b]) => b);
}

/** '평소보다 싼 상품'에 넣으려면 지금 판매 조건으로 쌓인 가격 기록이 이만큼은 있어야 한다 (일) */
export const BARGAIN_MIN_DAYS = 7;
/** 평균보다 이만큼(%) 넘게 싸면 할인이라기보다 구성·판매 조건이 바뀐 경우가 많아 넣지 않는다 */
export const BARGAIN_MAX_DROP = 40;

/** 지금 가격이 평소보다 싼 상품 (저점 판정이나 최근 최저가).
 *  2026-12-01: 기록 2~3일짜리·판매자를 바꾼 상품이 '반값'처럼 보여, 기록 7일 이상·하락 40% 이하만 넣는다 */
export function bargainProducts(): Product[] {
  return getProducts()
    .filter((p) => p.price && p.price.days >= BARGAIN_MIN_DAYS && (p.price.vsAvg ?? 0) >= -BARGAIN_MAX_DROP)
    .filter((p) => p.price && (p.price.verdict === "low" || p.price.lowestDays))
    .sort((a, b) => (a.price!.vsAvg ?? 0) - (b.price!.vsAvg ?? 0));
}

/** 가격 알림 '평소보다 싸지면' 기준: '평소보다 싼 상품'과 같은 조건 + 평균보다 3% 넘게 쌀 때 (tools/send_alerts.py 가 /price-index.json 으로 읽는다) */
export const ALERT_MIN_DROP = 3;
export function isAlertLow(p: Product): boolean {
  const s = p.price;
  if (!s || s.days < BARGAIN_MIN_DAYS || s.vsAvg === null) return false;
  if (s.vsAvg < -BARGAIN_MAX_DROP || s.vsAvg > -ALERT_MIN_DROP) return false;
  return s.verdict === "low" || !!s.lowestDays;
}

/** 성분 정보가 있는 상품 수 */
export function ingredientCoverage(): { with: number; total: number } {
  const all = getProducts();
  return { with: all.filter((p) => p.ing).length, total: all.length };
}

/**
 * 성분이 어바웃펫 상세 이미지에만 있어 아직 읽지 않은 사료 수 (관리자 알림용, 2026-12-03)
 * tools/image_nutrition.py 의 targets() 와 같은 기준: 판매 중인 사료, 단백질 값 없음, 어바웃펫 상품을 찾음, 이미지 기록에 없음
 */
export function imageBacklogCount(): number {
  const file = path.join(DATA_DIR, "products.json");
  const recFile = path.join(DATA_DIR, "image-nutrition.json");
  if (!fs.existsSync(file)) return 0;
  type Row = { id: string; category: string; inactive?: boolean; admin?: { inactive?: boolean }; nutrition?: { protein?: number } | null; aboutpetId?: string };
  const rows: Row[] = JSON.parse(fs.readFileSync(file, "utf-8")).products;
  const rec: Record<string, unknown> = fs.existsSync(recFile) ? JSON.parse(fs.readFileSync(recFile, "utf-8")) : {};
  return rows.filter(
    (p) =>
      (p.category === "dog-food" || p.category === "cat-food") &&
      !p.inactive &&
      !p.admin?.inactive &&
      !p.nutrition?.protein &&
      !!p.aboutpetId &&
      !(p.id in rec),
  ).length;
}
