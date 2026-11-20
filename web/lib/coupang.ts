// 쿠팡 파트너스 링크 설정 (저장소의 data/coupang.json).
// 사용자가 파트너스 대시보드에서 만든 링크를 채워 넣으면 사이트에 버튼과 배너가 생긴다.
import fs from "node:fs";
import path from "node:path";
import type { CategoryKey } from "./data";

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

export function coupangProductLink(productId: string): string | null {
  const link = load().products.find((p) => p.id === productId)?.link;
  return isLink(link) ? link : null;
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
