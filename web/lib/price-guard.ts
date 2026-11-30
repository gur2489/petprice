// 가격 이상 검사: 쿠팡 API가 돌려준 가격이 같은 분류의 보통 수준과 너무 다르면 화면에 가격을 보여 주지 않는다.
// (판매자가 터무니없는 값을 붙였거나, 다른 옵션·용량이 연결된 경우가 많다. 관리자가 [가격 맞음]을 누르면 그 가격은 다시 보인다)
//
// - 용량을 아는 상품: 100g당 가격이 같은 분류·비슷한 포장 크기(1kg 미만 / 1~5kg / 5kg 이상)의 중앙값보다 5배 초과 또는 5분의 1 미만
//   (2026-11-30: 10~20kg 대용량 저가 사료가 작은 포장까지 섞인 분류 전체 중앙값과 비교돼 '너무 싸다'로 잘못 걸림)
// - 용량을 모르는 상품: 판매가가 분류 중앙값의 8배 초과 또는 10분의 1 미만
// - 용품은 종류(방석·패드·장난감)마다 가격대가 달라 검사하지 않는다

export const UNIT_FACTOR = 5;
export const PRICE_HIGH = 8;
export const PRICE_LOW = 10;
/** 중앙값을 믿을 만큼 상품이 모였을 때만 검사한다 */
const MIN_SAMPLES = 8;

type Item = {
  id: string;
  category: string;
  price: { current: number; unit: { per100g: number } | null } | null;
  /** 관리자가 '이 가격 맞음'으로 확인한 가격 (그 가격 ±20% 안이면 검사를 건너뛴다) */
  priceOk: number | null;
};

function median(xs: number[]): number | null {
  if (xs.length < MIN_SAMPLES) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

const won = (n: number) => `${Math.round(n).toLocaleString("ko-KR")}원`;

/** 가격을 숨길 상품 id → 이유 */
export function findPriceOutliers(items: Item[]): Map<string, string> {
  const out = new Map<string, string>();
  const byCat = new Map<string, Item[]>();
  for (const p of items) {
    if (!p.price || p.category.endsWith("-goods")) continue;
    byCat.set(p.category, [...(byCat.get(p.category) ?? []), p]);
  }
  for (const list of byCat.values()) {
    const withUnit = list.filter((p) => p.price!.unit);
    const catUnitMed = median(withUnit.map((p) => p.price!.unit!.per100g));
    // 총 중량(g) = 판매가 ÷ 100g당 가격 × 100
    const band = (p: Item) => {
      const g = (p.price!.current / p.price!.unit!.per100g) * 100;
      // 5kg 포대가 계산 오차(4,999.9g)로 작은 쪽에 들어가지 않게 4.5kg부터 대용량으로 본다
      return g < 950 ? "1kg 미만" : g < 4500 ? "1~5kg" : "5kg 이상";
    };
    const bandMed = new Map<string, number | null>();
    for (const b of ["1kg 미만", "1~5kg", "5kg 이상"]) bandMed.set(b, median(withUnit.filter((p) => band(p) === b).map((p) => p.price!.unit!.per100g)));
    const priceMed = median(list.map((p) => p.price!.current));
    for (const p of list) {
      const { current, unit } = p.price!;
      // 관리자가 '가격 맞음'으로 확인한 가격에서 ±20% 안이면 그대로 보인다 (가격이 조금 바뀔 때마다 다시 숨기지 않게)
      if (p.priceOk && Math.abs(current / p.priceOk - 1) <= 0.2) continue;
      const b = unit ? band(p) : "";
      const unitMed = unit ? (bandMed.get(b) ?? catUnitMed) : null;
      const where = unit && bandMed.get(b) ? `같은 분류 ${b} 보통` : "같은 분류 보통";
      if (unit && unitMed) {
        if (unit.per100g > unitMed * UNIT_FACTOR) out.set(p.id, `100g당 ${won(unit.per100g)}: ${where}(${won(unitMed)})의 ${UNIT_FACTOR}배 초과`);
        else if (unit.per100g < unitMed / UNIT_FACTOR) out.set(p.id, `100g당 ${won(unit.per100g)}: ${where}(${won(unitMed)})의 ${UNIT_FACTOR}분의 1 미만`);
      } else if (!unit && priceMed) {
        if (current > priceMed * PRICE_HIGH) out.set(p.id, `${won(current)}: 같은 분류 보통 판매가(${won(priceMed)})의 ${PRICE_HIGH}배 초과`);
        else if (current < priceMed / PRICE_LOW) out.set(p.id, `${won(current)}: 같은 분류 보통 판매가(${won(priceMed)})의 ${PRICE_LOW}분의 1 미만`);
      }
    }
  }
  return out;
}
