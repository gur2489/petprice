// 쿠팡 파트너스 링크 설정 (저장소의 data/coupang.json).
// 사용자가 파트너스 대시보드에서 만든 링크를 채워 넣으면 사이트에 버튼과 배너가 생긴다.
//
// 상품 페이지에는 그 상품의 링크가 있을 때만 쿠팡 버튼을 보여 준다.
// (상품을 눌렀는데 분류·브랜드 검색 결과로 보내면 사용자를 속이는 셈이라 쓰지 않는다)
import fs from "node:fs";
import path from "node:path";
import type { CategoryKey, Product } from "./data";

type CoupangConfig = {
  /** 파트너스 배너 iframe 정보. 없으면 null */
  banner: { src: string; width: number; height: number } | null;
  categoryLinks: Partial<Record<CategoryKey, string>>;
  products: { id: string; name: string; link: string }[];
};

let cache: CoupangConfig | null = null;

function load(): CoupangConfig {
  if (cache) return cache;
  const file = path.join(process.cwd(), "..", "data", "coupang.json");
  cache = fs.existsSync(file)
    ? (JSON.parse(fs.readFileSync(file, "utf-8")) as CoupangConfig)
    : { banner: null, categoryLinks: {}, products: [] };
  return cache;
}

const isLink = (s: string | undefined): s is string => !!s && /^https:\/\/(link\.coupang\.com|coupa\.ng)\//.test(s);

export type CoupangTarget = {
  href: string;
  /** 버튼 문구 */
  label: string;
  exact: boolean;
};

/** 상품 페이지에서 쓸 쿠팡 링크. 그 상품의 링크가 없으면 null */
export function coupangFor(p: Product): CoupangTarget | null {
  const exact = load().products.find((x) => x.id === p.id)?.link;
  return isLink(exact) ? { href: exact, label: "쿠팡에서 이 상품 보기", exact: true } : null;
}

export function coupangCategoryLink(category: CategoryKey): string | null {
  const link = load().categoryLinks[category];
  return isLink(link) ? link : null;
}

export function coupangBanner() {
  return load().banner;
}

/** 쿠팡 링크나 배너가 하나라도 사이트에 있는지. 있으면 대가성 문구를 보여야 한다. */
export function coupangEnabled(): boolean {
  const c = load();
  return !!c.banner || Object.values(c.categoryLinks).some(isLink) || c.products.some((p) => isLink(p.link));
}

export const COUPANG_DISCLOSURE =
  "이 사이트의 쿠팡 링크를 통해 구매하시면 쿠팡 파트너스 활동의 일환으로 일정액의 수수료를 제공받습니다. 구매 금액에는 차이가 없습니다.";
