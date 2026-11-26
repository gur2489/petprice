// OCR 글자에서 성분 수치 찾기. 확실하지 않은 값은 비워 두고, 관리자가 이미지를 보고 확인·수정한다.
// (브라우저 확장과 Node 시험에서 함께 쓰려고 전역 함수로 둔다)
//
// 성분표는 두 가지 모양이 있다:
//  1) 한 줄에 이름과 값: "조단백질 32% 이상, 조지방 15% 이상 …"
//  2) 표: 이름이 한 줄(칸)에, 값은 그 아래 줄(칸)에 같은 순서로   조단백 | 조지방 | 칼슘 | 인
//                                                                  7.2%이상 | 1%이상 | …
// 표는 이름 칸 수와 값 칸 수가 같을 때만 순서대로 짝짓는다. 숫자를 잘못 읽어 범위를 벗어나면(예: 396, 119%) 그 칸은 비운다.
// 한 이미지에 표가 여러 개면(예: 습식 파우치 + 건식) 표마다 따로 모으고, 건식이면 수분 14% 이하인 표,
// 그리고 표 앞 '제품명' 글자가 상품명과 많이 겹치는 표를 고른다.

const LABELS = [
  // OCR이 자주 틀리는 모양까지 받는다 (예: 칼슘 → 칼슴, 조회분 → 조희분)
  ["protein", /^조?\s*단\s*[백빽뱍]\s*질?(?:\(.*\))?$|^crude\s*protein/i],
  ["fat", /^조?\s*지\s*[방빙](?:\(.*\))?$|^crude\s*fat/i],
  ["fiber", /^조?\s*섬\s*[유우](?:\(.*\))?$|^crude\s*fib(?:er|re)/i],
  ["ash", /^조?\s*[회희]\s*분(?:\(.*\))?$|^crude\s*ash|^ash$/i],
  ["moisture", /^수\s*[분뷴](?:\(.*\))?$|^moisture/i],
  ["calcium", /^칼\s*[슘슴숨슐](?:\(.*\))?$|^calcium/i],
  ["phosphorus", /^인(?:\s*\(P\))?$|^phosphorus/i],
];
const labelOf = (cell) => {
  const c = cell.replace(/[:：]/g, "").replace(/\s*(최소|최대|이상|이하|min|max)\s*$/i, "").trim();
  return (LABELS.find(([, re]) => re.test(c)) || [null])[0];
};
const isValueCell = (cell) => /^[0-9]/.test(cell.trim());
/** 값 칸에서 숫자: "7.2%이상" → 7.2, "1,2%" → 1.2. % 가 없거나 범위를 벗어나면 null (잘못 읽은 것) */
const valueOf = (cell) => {
  const m = cell.replace(/(\d),(\d)/g, "$1.$2").match(/^([0-9]{1,2}(?:\.[0-9]{1,2})?)\s*%/);
  if (!m) return null;
  const v = Number(m[1]);
  return v > 0 && v < 100 ? v : null;
};

// 한 줄 안에 이름과 값이 함께 있는 경우 (줄바꿈은 넘지 않는다)
const num = "([0-9]{1,2}(?:[.,][0-9]{1,2})?)[ \\t]*%";
const INLINE = [
  ["protein", new RegExp(`조[ \\t]*단[ \\t]*[백빽뱍][ \\t]*질?[ \\t]*(?:\\([^)\\n]*\\))?[ \\t]*:?[ \\t]*(?:최소|이상)?[ \\t]*${num}`), new RegExp(`crude[ \\t]*protein[^0-9\\n]{0,15}${num}`, "i")],
  ["fat", new RegExp(`조[ \\t]*지[ \\t]*[방빙][ \\t]*(?:\\([^)\\n]*\\))?[ \\t]*:?[ \\t]*(?:최소|이상)?[ \\t]*${num}`), new RegExp(`crude[ \\t]*fat[^0-9\\n]{0,15}${num}`, "i")],
  ["fiber", new RegExp(`조[ \\t]*섬[ \\t]*[유우][ \\t]*(?:\\([^)\\n]*\\))?[ \\t]*:?[ \\t]*(?:최대|이하)?[ \\t]*${num}`), new RegExp(`crude[ \\t]*fib(?:er|re)[^0-9\\n]{0,15}${num}`, "i")],
  ["ash", new RegExp(`조[ \\t]*[회희][ \\t]*분[ \\t]*(?:\\([^)\\n]*\\))?[ \\t]*:?[ \\t]*(?:최대|이하)?[ \\t]*${num}`), new RegExp(`crude[ \\t]*ash[^0-9\\n]{0,15}${num}`, "i")],
  ["moisture", new RegExp(`수[ \\t]*[분뷴][ \\t]*(?:\\([^)\\n]*\\))?[ \\t]*:?[ \\t]*(?:최대|이하)?[ \\t]*${num}`), new RegExp(`moisture[^0-9\\n]{0,15}${num}`, "i")],
  ["calcium", new RegExp(`칼[ \\t]*[슘슴숨슐][ \\t]*(?:\\([^)\\n]*\\))?[ \\t]*:?[ \\t]*(?:최소|이상)?[ \\t]*${num}`), new RegExp(`calcium[^0-9\\n]{0,15}${num}`, "i")],
  ["phosphorus", new RegExp(`(?:^|[^가-힣])인[ \\t]*(?:\\(P\\))?[ \\t]*:?[ \\t]*(?:최소|이상)?[ \\t]*${num}`), new RegExp(`phosphorus[^0-9\\n]{0,15}${num}`, "i")],
];

function inlineValues(line) {
  const out = {};
  for (const [key, ...pats] of INLINE)
    for (const re of pats) {
      const m = line.match(re);
      if (m) {
        const v = Number(m[1].replace(",", "."));
        if (v > 0 && v < 100) {
          out[key] = v;
          break;
        }
      }
    }
  return out;
}

const FILLER = new Set("강아지 고양이 반려견 반려묘 사료 건식 습식 건식사료 독 캣 dog cat 정품 1개 용".split(" "));
const words = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/\d+(?:\.\d+)?\s*(?:kg|g)\b/g, " ")
    .replace(/[^0-9a-z가-힣]+/g, " ")
    .split(" ")
    .filter((w) => w.length > 1 && !FILLER.has(w));

/* exported parseNutrition */
function parseNutrition(raw, hint) {
  const text = String(raw).replace(/[％]/g, "%").replace(/[：]/g, ":").replace(/[|]/g, "  ");
  // 칸 나누기: 두 칸 이상 띄운 곳을 칸 경계로 (표), 한 줄에 하나뿐이면 그 줄이 한 칸
  const cells = [];
  for (const line of text.split("\n")) {
    const t = line.trim();
    if (!t) continue;
    for (const c of t.split(/\s{2,}/)) if (c.trim()) cells.push({ text: c.trim(), line: t });
  }

  const sets = [];
  let cur = null;
  let ctx = [];
  const startSet = () => {
    cur = { values: {}, context: ctx.join(" ") };
    sets.push(cur);
    ctx = [];
  };
  const put = (key, v) => {
    if (!cur || (key === "protein" && cur.values.protein !== undefined)) startSet();
    if (cur.values[key] === undefined && v !== null) cur.values[key] = v;
    else if (cur.values[key] === undefined) cur.values[key] = null; // 칸은 있었는데 숫자를 못 읽음
  };

  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i].text;
    if (labelOf(cell)) {
      // 이름 칸 묶음 (사이에 낀 짧은 알 수 없는 칸은 잘못 읽은 이름으로 보고 자리만 지킨다)
      const head = [];
      let j = i;
      while (j < cells.length && !isValueCell(cells[j].text)) {
        const k = labelOf(cells[j].text);
        if (k) head.push(k);
        else if (cells[j].text.length <= 3 && head.length) head.push(null);
        else if (head.length) break;
        j++;
      }
      // 이름 사이 칸이 아닌 '등록 성분' 같은 머리말은 건너뛰고 값 칸 묶음
      let skip = 0;
      while (j < cells.length && !isValueCell(cells[j].text) && !labelOf(cells[j].text) && skip < 2) {
        j++;
        skip++;
      }
      const vals = [];
      while (j < cells.length && isValueCell(cells[j].text)) vals.push(cells[j++].text);
      if (head.filter(Boolean).length >= 2 && vals.length === head.length) {
        head.forEach((k, n) => k && put(k, valueOf(vals[n])));
        i = j - 1;
        continue;
      }
      // 이름 하나 바로 다음 칸이 값 하나면 짝 (글자를 한 줄씩 따로 읽은 경우: "조단백질" ↵ "32.0% 이상")
      if (head.length === 1 && head[0] && vals.length >= 1 && skip === 0) {
        put(head[0], valueOf(vals[0]));
        i = j - vals.length;
        continue;
      }
      // 표가 아니면 그 줄 안의 '이름 값' 짝을 본다
      const inl = inlineValues(cells[i].line);
      for (const [k, v] of Object.entries(inl)) put(k, v);
      continue;
    }
    ctx.push(cell);
    if (ctx.length > 40) ctx.shift();
  }
  // 이름 칸이 하나도 없이 한 줄에 다 적힌 경우 (예: "조단백질 32% 이상, 조지방 15% 이상 …")
  if (!sets.length)
    for (const line of text.split("\n")) {
      const inl = inlineValues(line);
      for (const [k, v] of Object.entries(inl)) put(k, v);
    }

  // 표 고르기: 건식이면 수분 14% 이하(또는 수분 칸 없음), 제품명이 상품명과 많이 겹치는 표, 값이 많은 표
  const want = words(hint && hint.name);
  const score = (s) => {
    const ctxWords = new Set(words(s.context));
    const nameHit = want.length ? want.filter((w) => ctxWords.has(w) || s.context.toLowerCase().includes(w)).length / want.length : 0;
    // 상품명에 없는 '파우치·캔·습식' 이 표 앞에 있으면 다른 제품
    const wetCtx = /파우치|습식|캔|그레이비|젤리|무스/.test(s.context) && !/파우치|습식|캔/.test((hint && hint.name) || "");
    const m = s.values.moisture;
    const dryOk = !(hint && hint.dry) || ((m === undefined || m === null || m <= 14) && !wetCtx);
    const found = Object.values(s.values).filter((v) => v !== null).length;
    return { s, dryOk, nameHit, found };
  };
  const ranked = sets.map(score).filter((r) => r.dryOk && r.found > 0).sort((a, b) => b.nameHit - a.nameHit || b.found - a.found);
  const pick = ranked[0] ? ranked[0].s.values : {};
  const values = Object.fromEntries(Object.entries(pick).filter(([, v]) => v !== null));

  // 원재료: "원료 구성 / 원재료 / 사용한 원료의 명칭" 다음 글자 (관리자가 다듬는다)
  const compact = text.replace(/(?<=[가-힣])[ \t]+(?=[가-힣])/g, "");
  const ing = compact.match(/(?:원료\s*구성|원재료(?:명)?(?:및\s*함량)?|원료의\s*명칭)\s*:?\s*([^\n]{20,600})/);
  const ingText = ing ? ing[1].split(/급여\s*방법|급여량|보관\s*방법|주의\s*사항|원산지|제조\s*(?:원|사|일)|유통\s*기한|등록\s*성분/)[0].trim() : null;
  return { values, ingredients: ingText || null, found: Object.keys(values).length, tables: sets.length };
}

if (typeof module !== "undefined") module.exports = { parseNutrition };
