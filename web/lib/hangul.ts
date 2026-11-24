// 한글 검색 도우미: 초성 검색(ㄹㅇㅋㄴ → 로얄캐닌)과 띄어쓰기 무시 비교

const CHO = ["ㄱ", "ㄲ", "ㄴ", "ㄷ", "ㄸ", "ㄹ", "ㅁ", "ㅂ", "ㅃ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅉ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];

/** 글자마다 초성으로 바꾼다 (한글이 아닌 글자는 그대로) */
export function initials(s: string): string {
  let out = "";
  for (const ch of s) {
    const c = ch.charCodeAt(0) - 0xac00;
    out += c >= 0 && c < 11172 ? CHO[Math.floor(c / 588)] : ch;
  }
  return out;
}

/** 초성만으로 된 검색어인지 (예: "ㄹㅇㅋㄴ") */
export const isInitials = (q: string) => /^[ㄱ-ㅎ]+$/.test(q);

const squash = (s: string) => s.toLowerCase().replace(/\s+/g, "");

/** 검색어 한 단어가 글에 들어 있는지: 띄어쓰기 무시, 초성 검색 지원 */
export function matchTerm(hay: string, term: string): boolean {
  const h = squash(hay);
  const t = squash(term);
  if (!t) return true;
  if (h.includes(t)) return true;
  return isInitials(t) && initials(h).includes(t);
}
