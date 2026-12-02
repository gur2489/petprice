// 빌드할 때 data/prices.json(쿠팡 파트너스 API로 매일 기록한 가격)을 읽는다.
// 파일이 없거나 비어 있으면(키 등록 전) 가격 기능은 모두 숨겨지고 지금 화면 그대로 보인다.
import fs from "node:fs";
import path from "node:path";
import { computeStats, markBlips, MIN_DAYS_FOR_VERDICT, type PricePoint, type Verdict } from "./stats";
import { parseTotalGrams, unitPrice, type UnitPrice } from "./units";

const FILE = path.join(process.cwd(), "..", "data", "prices.json");

type Raw = { h: [string, number][]; seen: string; t?: string; rocket?: boolean; m?: string };
type RawDoc = { updatedAt: string | null; products: Record<string, Raw> };

/** 이만큼 기록이 쌓이면 "최근 N일 최저가"를 보여 준다 (저점 판정과 같은 7일) */
export const MIN_DAYS_FOR_LOWEST = MIN_DAYS_FOR_VERDICT;
/** 이만큼 쌓이면 "평균보다 n% 싸요"를 보여 준다 */
export const MIN_DAYS_FOR_AVG = MIN_DAYS_FOR_VERDICT;
/** 마지막 수집 날보다 이만큼 오래 확인되지 않은 가격은 판매 중지 등으로 보고 숨긴다 */
const STALE_DAYS = 3;

export type PriceSummary = {
  current: number;
  /** 가격을 마지막으로 확인한 날 (YYYY-MM-DD) */
  asOf: string;
  /** 그 시각 (HH:MM, 한국). 시각을 기록하기 전 값이면 null */
  asOfTime: string | null;
  rocket: boolean;
  /** 기록된 날 수 */
  days: number;
  /** 최근 90일 최저·평균·최고 */
  min: number;
  avg: number;
  max: number;
  verdict: Verdict;
  /** 기록이 충분할 때 "최근 N일 중 최저가"면 N */
  lowestDays: number | null;
  /** 기록이 충분할 때 평균 대비 % (음수면 평균보다 쌈) */
  vsAvg: number | null;
  unit: UnitPrice | null;
  /** 쿠팡 페이지에서 확인한 총 중량과 쿠팡 옵션명에 적힌 용량이 다르면 둘 다 (이때는 100g당 가격을 보여 주지 않는다) */
  sizeConflict: { page: number; name: number } | null;
  /** 최저·평균·최고·판정 계산에서 뺀 '하루만 튄 가격' */
  skipped: { date: string; price: number }[];
};

let doc: RawDoc | null = null;
function load(): RawDoc {
  if (doc) return doc;
  try {
    doc = JSON.parse(fs.readFileSync(FILE, "utf-8")) as RawDoc;
  } catch {
    doc = { updatedAt: null, products: {} };
  }
  return doc;
}

const DAY = 86_400_000;
const toTime = (d: string) => new Date(d + "T00:00:00Z").getTime();
const toDate = (t: number) => new Date(t).toISOString().slice(0, 10);

/** 가격이 바뀐 날만 적힌 기록을 하루 단위 기록으로 펼친다 (바뀌기 전까지 같은 가격) */
export function getPriceHistory(id: string): PricePoint[] {
  const raw = load().products[id];
  if (!raw?.h.length) return [];
  const out: PricePoint[] = [];
  const end = toTime(raw.seen);
  let i = 0;
  for (let t = toTime(raw.h[0][0]); t <= end; t += DAY) {
    const d = toDate(t);
    while (i + 1 < raw.h.length && raw.h[i + 1][0] <= d) i++;
    out.push({ date: d, price: raw.h[i][1], soldOut: false });
  }
  return out;
}

/** 가장 최근 수집 날짜 */
export function lastCollected(): string | null {
  return load().updatedAt?.slice(0, 10) ?? null;
}

export function hasAnyPrice(): boolean {
  return Object.keys(load().products).length > 0;
}

/** 상품 목록·카드에 쓰는 가격 요약. 기록이 없거나 오래됐으면 null. names 는 용량을 찾을 상품명 (먼저 찾은 것 사용), confirmedGrams 는 쿠팡 페이지에서 확인한 총 중량. */
export function getPriceSummary(id: string, names: (string | null | undefined)[], confirmedGrams?: number | null, perGram = false, since?: string | null): PriceSummary | null {
  const raw = load().products[id];
  const last = lastCollected();
  if (!raw?.h.length || !last) return null;
  if ((toTime(last) - toTime(raw.seen)) / DAY > STALE_DAYS) return null;
  // 연결한 판매자가 아니라 같은 옵션의 다른 판매자 가격으로 기록된 값은 쿠팡 화면(링크로 열리는 판매자) 가격과 다를 수 있어
  // 보여 주지 않는다. 다음 수집이 링크를 그 판매자로 바꾸면서 다시 기록한다 (tools/collect_prices.py)
  if (raw.m === "item" || raw.m === "product") return null;

  // 판매자·옵션·상품을 바꿔 연결한 날(since) 전의 가격은 다른 판매 조건의 값이라 평균·최저·저점 판정에 넣지 않는다
  // (2026-12-01: 판매자를 바꾼 챠오츄르 25,530원 → 11,220원이 '평소보다 56% 싼' 상품으로 보임). 그래프는 전체 기록을 그대로 보여 준다
  const all = getPriceHistory(id);
  const cut = since ? all.filter((p) => p.date >= since) : all;
  const points = cut.length ? cut : all.slice(-1);
  // 하루만 튄 가격은 계산에서 뺀다 (그래프에는 표시). 기록 일수는 그대로 센다
  const blips = markBlips(points.map((p) => p.price));
  const s = computeStats(points.filter((_, i) => !blips[i]));
  const days = points.length;
  const current = s.current.price;
  // 쿠팡 상품 페이지에서 확인한 총 중량이 있으면 그 값을, 없으면 상품명에 적힌 용량을 쓴다
  const nameGrams = names.map((n) => (n ? parseTotalGrams(n) : null)).find((g) => g) || null;
  // 쿠팡 페이지에서 확인한 총 중량과 옵션명 용량이 10% 넘게 다르면 어느 쪽이 맞는지 알 수 없어 100g당 가격을 내지 않는다
  // (2026-11-30: 요세라 라이트 바이탈 페이지 900g / 옵션명 12.5kg → 100g당 13,991원으로 잘못 보임)
  const sizeConflict = confirmedGrams && nameGrams && Math.abs(confirmedGrams / nameGrams - 1) > 0.1 ? { page: confirmedGrams, name: nameGrams } : null;
  const grams = sizeConflict ? null : confirmedGrams || nameGrams;
  return {
    current,
    asOf: raw.seen,
    asOfTime: raw.t ?? null,
    rocket: !!raw.rocket,
    days,
    min: s.windowMin,
    avg: s.windowAvg,
    max: s.windowMax,
    verdict: days >= MIN_DAYS_FOR_VERDICT ? s.verdict : "collecting",
    lowestDays: days >= MIN_DAYS_FOR_LOWEST && current <= s.windowMin && s.windowMax > s.windowMin ? Math.min(days, 90) : null,
    vsAvg: days >= MIN_DAYS_FOR_AVG && s.windowAvg > 0 ? ((current - s.windowAvg) / s.windowAvg) * 100 : null,
    unit: unitPrice(current, grams, perGram),
    sizeConflict,
    skipped: points.filter((_, i) => blips[i]).map(({ date, price }) => ({ date, price })),
  };
}

export type ChartPoint = { date: string; price: number; blip?: boolean; before?: boolean };

/** 상품 페이지 그래프용 기록: 판매 조건을 바꾸기 전(before)과 하루만 튄 값(blip)을 표시해 둔다 */
export function getChartPoints(id: string, since?: string | null): ChartPoint[] {
  const all = getPriceHistory(id);
  const after = since ? all.filter((p) => p.date >= since) : all;
  const blips = markBlips(after.map((p) => p.price));
  const blipDates = new Set(after.filter((_, i) => blips[i]).map((p) => p.date));
  return all.map(({ date, price }) => ({
    date,
    price,
    ...(since && date < since && after.length ? { before: true } : {}),
    ...(blipDates.has(date) ? { blip: true } : {}),
  }));
}

/** "11월 26일" */
export function koDate(iso: string): string {
  const [, m, d] = iso.split("-");
  return `${Number(m)}월 ${Number(d)}일`;
}

/** "11월 26일 18시" (시각이 없으면 날짜만) */
export function koDateTime(iso: string, time?: string | null): string {
  return time ? `${koDate(iso)} ${Number(time.slice(0, 2))}시` : koDate(iso);
}

/** 가장 최근 가격 기록 시각 ("11월 30일 14시") */
export function lastCollectedLabel(): string | null {
  const at = load().updatedAt;
  return at ? koDateTime(at.slice(0, 10), at.slice(11, 16) || null) : null;
}
