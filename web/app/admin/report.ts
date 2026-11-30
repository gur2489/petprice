// 관리자 화면이 함께 쓰는 보고서 형식과 불러오기
export type AdminProduct = {
  id: string;
  name: string;
  brand: string | null;
  category: string;
  categoryName: string;
  image: string | null;
  link: string;
  price: number | null;
  priceAsOf: string | null;
  /** 가격 이상으로 화면에서 뺀 가격과 이유 */
  priceHeld: { reason: string; price: number } | null;
  /** 쿠팡 페이지 총 중량과 옵션명 용량이 다름 (100g당 가격 숨김) */
  sizeConflict?: { page: number; name: number } | null;
  unit: string | null;
  hasIngredients: boolean;
  comparable: boolean;
  held: string | null;
  /** 성분 출처 확인 보류 (관리자가 [성분 맞음]·[성분 지우기]로 정한다) */
  heldByCheck?: boolean;
  inactive: { since: string; reason?: string; manual?: boolean } | null;
  vendorItemId: string | null;
  coupangUrl: string | null;
  linkedBy: string | null;
  linkedAt: string | null;
  gramsSource: string | null;
};
type Ref = { id: string; name: string };
export type Issues = {
  builtAt: string;
  lastCollected: string | null;
  collectionLate: boolean;
  hidden: (Ref & { since: string; reason: string })[];
  held: (Ref & { reason: string })[];
  relinkedToday: Ref[];
  priceJumps: (Ref & { prev: number; cur: number; pct: number })[];
  noPrice: Ref[];
  priceHeld?: (Ref & { price: number; reason: string })[];
  noSize: number;
  noIngredients: number;
  notComparable: number;
  total: number;
  appliedLastId: number;
};
export type Report = { issues: Issues; products: AdminProduct[] };
export type Edit = { id: number; productId: string; action: string; value: string | null; createdAt: string };

export const ACTION_LABEL: Record<string, string> = {
  hide: "숨김",
  show: "되살림",
  block: "사이트에서 제외",
  rename: "이름 바꿈",
  grams: "총 중량",
  coupangUrl: "쿠팡 주소 다시 연결",
  note: "메모",
  priceOk: "가격 맞음",
  ingredientOk: "성분 맞음",
  ingredientClear: "성분 지우기",
};

export const loadReport = (): Promise<Report> => fetch("/admin-report.json", { cache: "no-store" }).then((r) => r.json());
export const loadEdits = (): Promise<Edit[]> =>
  fetch("/api/admin/edits", { cache: "no-store" })
    .then((r) => r.json())
    .then((d) => d.items ?? [])
    .catch(() => []);
