// OCR 글자에서 성분 수치 찾기. 확실하지 않은 값은 비워 두고, 관리자가 이미지를 보고 확인·수정한다.
// (브라우저 확장과 Node 시험에서 함께 쓰려고 전역 함수로 둔다)

/* exported parseNutrition */
function parseNutrition(raw) {
  // OCR이 흔히 헷갈리는 글자 정리: 쉼표 소수점, 전각 기호, 띄어 쓴 한글
  const text = String(raw)
    .replace(/[％]/g, "%")
    .replace(/[：]/g, ":")
    .replace(/(\d),(\d)(?=\s*%)/g, "$1.$2")
    .replace(/[|]/g, " ");
  // 한글 사이 띄어쓰기를 지운 판 (예: "조 단 백 질" → "조단백질")
  const compact = text.replace(/(?<=[가-힣])\s+(?=[가-힣])/g, "");
  const num = "([0-9]{1,2}(?:\\.[0-9]{1,2})?)\\s*%";
  const rules = [
    // 괄호 속 글자는 OCR이 자주 틀리는 모양까지 받는다 (예: 칼슘 → 칼슴, 조회분 → 조희분)
    ["protein", [new RegExp(`조\\s*단\\s*[백빽뱍]\\s*질?\\s*(?:\\(.*?\\))?\\s*:?\\s*(?:최소|이상)?\\s*${num}`), new RegExp(`crude\\s*protein[^0-9]{0,15}${num}`, "i")]],
    ["fat", [new RegExp(`조\\s*지\\s*[방빙]\\s*(?:\\(.*?\\))?\\s*:?\\s*(?:최소|이상)?\\s*${num}`), new RegExp(`crude\\s*fat[^0-9]{0,15}${num}`, "i")]],
    ["fiber", [new RegExp(`조\\s*섬\\s*[유우]\\s*(?:\\(.*?\\))?\\s*:?\\s*(?:최대|이하)?\\s*${num}`), new RegExp(`crude\\s*fib(?:er|re)[^0-9]{0,15}${num}`, "i")]],
    ["ash", [new RegExp(`조\\s*[회희]\\s*분\\s*(?:\\(.*?\\))?\\s*:?\\s*(?:최대|이하)?\\s*${num}`), new RegExp(`(?:crude\\s*)?ash[^0-9]{0,15}${num}`, "i")]],
    ["moisture", [new RegExp(`수\\s*[분뷴]\\s*(?:\\(.*?\\))?\\s*:?\\s*(?:최대|이하)?\\s*${num}`), new RegExp(`moisture[^0-9]{0,15}${num}`, "i")]],
    ["calcium", [new RegExp(`칼\\s*[슘슴숨슐]\\s*(?:\\(.*?\\))?\\s*:?\\s*(?:최소|이상)?\\s*${num}`), new RegExp(`calcium[^0-9]{0,15}${num}`, "i")]],
    ["phosphorus", [new RegExp(`(?:^|[^가-힣])인\\s*(?:\\(P\\))?\\s*:?\\s*(?:최소|이상)?\\s*${num}`), new RegExp(`phosphorus[^0-9]{0,15}${num}`, "i")]],
  ];
  const values = {};
  for (const [key, pats] of rules) {
    for (const re of pats) {
      const m = compact.match(re) || text.match(re);
      if (m) {
        const v = Number(m[1]);
        if (v > 0 && v < 100) {
          values[key] = v;
          break;
        }
      }
    }
  }
  // 원재료: "원료(원재료) 구성" 다음 글자 몇 줄 (관리자가 다듬는다)
  const ing = compact.match(/(?:원료\s*구성|원재료(?:명)?(?:및\s*함량)?|원료)\s*:?\s*([^\n]{20,600})/);
  // 원재료 뒤에 이어 붙은 다음 제목(급여 방법, 보관 방법 등)은 잘라 낸다
  const ingText = ing ? ing[1].split(/급여\s*방법|급여량|보관\s*방법|주의\s*사항|원산지|제조\s*(?:원|사|일)|유통\s*기한|등록\s*성분/)[0].trim() : null;
  return { values, ingredients: ingText || null, found: Object.keys(values).length };
}

if (typeof module !== "undefined") module.exports = { parseNutrition };
