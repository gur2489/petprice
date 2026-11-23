// 원료 목록에서 알레르기 주의 원료를 찾는다. (브라우저·빌드 공용, 순수 함수)
//
// 원칙
// - 원료 이름에 들어 있는지로만 판단한다. 공장 교차 오염 같은 정보는 알 수 없다.
// - 기름·지방 형태(닭 지방, 어유 등)도 보수적으로 '들어 있음'으로 본다.
// - 헷갈리는 이름을 피한다: 밀크시슬(밀 아님), 완두콩·렌틸콩(대두 아님), 치킨밀·글루텐밀의 '밀'(가루라는 뜻), 콘드로이틴(옥수수 아님).

export const ALLERGENS = [
  { key: "chicken", label: "닭", re: /닭|치킨|계육|가금|chicken|poultry/i },
  { key: "beef", label: "소", re: /소고기|쇠고기|우육|비프|beef|소 ?(간|폐|지방|연골|심장|내장|힘줄)/i },
  { key: "pork", label: "돼지", re: /돼지|포크|pork/i },
  { key: "lamb", label: "양", re: /양고기|램|lamb|머튼|mutton|양 ?(간|폐|지방|내장|심장)/i },
  { key: "duck", label: "오리", re: /오리|duck/i },
  { key: "turkey", label: "칠면조", re: /칠면조|turkey/i },
  {
    key: "fish",
    label: "생선",
    re: /생선|어분|어유|피쉬|fish|연어|salmon|청어|herring|정어리|고등어|대구|가자미|참치|넙치|광어|명태|송어|멸치|메를루사|메롤루사|헤이크|흰살|hake|mackerel|sardine|pollock|flounder|\bcod\b|tuna|anchov|trout|whitefish|pilchard|redfish|monkfish|walleye|perch/i,
  },
  { key: "egg", label: "달걀", re: /계란|달걀|전란|난황|난백|egg/i },
  { key: "dairy", label: "유제품", re: /우유|유청|치즈|요거트|요구르트|유당|분유|카제인|milk(?! ?thistle)|whey|cheese/i },
  // '밀'은 낱말 첫머리에 올 때만 (치킨밀·글루텐밀 같은 '가루'는 제외, 밀크시슬·밀렛 제외)
  { key: "wheat", label: "밀", re: /(?:^|[\s,(·/]|통)밀(?!크|렛|웜)|소맥|wheat/i },
  { key: "corn", label: "옥수수", re: /옥수수|corn(?!flower)|메이즈|maize/i },
  { key: "soy", label: "대두", re: /대두|soy|(?<!완두|병아리|렌틸|강낭|호랑이|녹두|흰강낭|병아리 |완두 )콩(?!팥)/i },
] as const;

export type AllergenKey = (typeof ALLERGENS)[number]["key"];

export const ALLERGEN_LABEL = Object.fromEntries(ALLERGENS.map((a) => [a.key, a.label])) as Record<AllergenKey, string>;

/** 원료 목록에 들어 있는 주의 원료 (원료 정보가 없으면 null) */
export function findAllergens(ingredients: string[] | null | undefined): AllergenKey[] | null {
  if (!ingredients?.length) return null;
  const found: AllergenKey[] = [];
  for (const a of ALLERGENS) {
    if (ingredients.some((x) => a.re.test(x))) found.push(a.key);
  }
  return found;
}

/** 받침에 맞는 조사 ("닭이", "소가", "생선을", "달걀을") */
export function josa(word: string, pair: "이/가" | "을/를" | "은/는"): string {
  const ch = word.charCodeAt(word.length - 1);
  const batchim = ch >= 0xac00 && ch <= 0xd7a3 && (ch - 0xac00) % 28 !== 0;
  const [a, b] = pair.split("/");
  return word + (batchim ? a : b);
}
