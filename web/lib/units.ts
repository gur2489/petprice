// 상품명에서 총 중량(g)을 추정한다. 확실하지 않으면 null을 돌려준다.
// 예: "로얄캐닌 미니 어덜트 3kg" → 3000, "[24개세트] 알모네이쳐 캔 70g" → 1680,
//     "초유한스푼 스틱 120g(2gX60포)" → 120, "로얄캐닌 캣 키튼 (1.2kg,4kg,10kg)" → null

const WEIGHT_RE = /(\d+(?:\.\d+)?)\s*(kg|g)(?![a-z])/gi;

export function parseTotalGrams(title: string): number | null {
  // 유통기한 표기(exp24.03.01 등)와 괄호 속 소분 정보는 무게 계산에서 뺀다.
  const cleaned = title
    .replace(/exp\s*[\d.]+/gi, " ")
    .replace(/\([^)]*\)/g, (m) => (/[xX×*]\s*\d/.test(m) ? " " : m));

  if (/모아보기|골라담기|택\s*1|선택/.test(cleaned)) return null;

  const weights = [...cleaned.matchAll(WEIGHT_RE)].map((m) =>
    m[2].toLowerCase() === "kg" ? parseFloat(m[1]) * 1000 : parseFloat(m[1]),
  );
  const distinct = [...new Set(weights)].sort((a, b) => a - b);
  // 총량과 낱개가 함께 적힌 경우("1.2kg(400g3개)"): 큰 값이 작은 값의 정수배이고 그 개수가 적혀 있으면 큰 값이 총량
  if (distinct.length === 2) {
    const k = distinct[1] / distinct[0];
    const n = Math.round(k);
    if (Math.abs(k - n) < 0.01 && new RegExp(`(?<!\\d)${n}\\s*(?:개|팩|봉|입)`).test(cleaned)) return distinct[1];
    return null;
  }
  // 그 밖에 여러 용량이 섞여 있으면(옵션 상품) 판단하지 않는다.
  if (distinct.length !== 1) return null;
  const unit = distinct[0];
  if (!(unit > 0)) return null;

  let multiplier = 1;
  const set = cleaned.match(/(\d+)\s*개\s*세트/);
  if (set) multiplier *= parseInt(set[1], 10);

  const afterWeight = cleaned.slice(cleaned.search(WEIGHT_RE));
  // 쿠팡 옵션명은 "…, 15g, 120개"처럼 개수가 용량 뒤에 오기도 하고 "…, 120개, 15g"처럼 앞에 오기도 한다 (2026-11-30)
  const times =
    afterWeight.match(/[xX×*]\s*(\d+)/) ??
    afterWeight.match(/(\d+)\s*(?:개입|팩|캔|봉|개)(?!\s*세트)/) ??
    cleaned.match(/(\d+)\s*(?:개입|팩|캔|봉|개)\s*,\s*\d+(?:\.\d+)?\s*(?:kg|g)(?![a-z])/i);
  if (times) multiplier *= parseInt(times[1], 10);

  const total = unit * multiplier;
  // 비정상적으로 큰 값(파싱 실수)은 버린다.
  if (total > 100_000) return null;
  return total;
}

export type UnitPrice = { label: string; value: number; per100g: number };

/**
 * 판매가와 총 중량으로 단위 가격을 계산한다.
 * 상품끼리 바로 비교할 수 있게 용량과 상관없이 늘 100g당으로 쓴다
 * (가격표시제 단위가격 표시 품목에서 반려동물 사료의 표시 단위가 100g).
 */
export function unitPrice(price: number, grams: number | null, perGram = false): UnitPrice | null {
  if (!grams) return null;
  const per100g = (price / grams) * 100;
  // 영양제는 용량이 작아 100g당으로 쓰면 판매가보다 커져서 1g당으로 쓴다 (per100g 는 정렬용으로 그대로 둔다)
  if (perGram) {
    const perG = price / grams;
    return { label: "1g당", value: perG < 10 ? Math.round(perG * 10) / 10 : Math.round(perG), per100g };
  }
  return { label: "100g당", value: Math.round(per100g), per100g };
}
