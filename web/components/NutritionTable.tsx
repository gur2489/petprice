import { NUTRIENT_LABEL, NUTRIENT_ORDER, fmtPct, type Ingredients } from "@/lib/nutrition";

const MACRO_COLORS = {
  protein: "#ff6b3d",
  fat: "#ffb020",
  carbs: "#5b8def",
  fiber: "#2fa67a",
  ash: "#a0a7b4",
} as const;

/** 수분 제외 기준 주요 성분 구성 막대 */
export function MacroBar({ ing }: { ing: Ingredients }) {
  const dm = ing.dryMatter;
  const parts = (Object.keys(MACRO_COLORS) as (keyof typeof MACRO_COLORS)[])
    .map((k) => ({ k, v: dm[k] ?? 0 }))
    .filter((x) => x.v > 0);
  const total = parts.reduce((a, b) => a + b.v, 0);
  if (!total) return null;
  return (
    <div>
      <div className="flex h-4 overflow-hidden rounded-full">
        {parts.map(({ k, v }) => (
          <div key={k} style={{ width: `${(v / total) * 100}%`, background: MACRO_COLORS[k] }} title={`${NUTRIENT_LABEL[k]} ${v}%`} />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs tabular">
        {parts.map(({ k, v }) => (
          <span key={k} className="flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: MACRO_COLORS[k] }} />
            {NUTRIENT_LABEL[k]} <b>{+v.toFixed(1)}%</b>
          </span>
        ))}
      </div>
    </div>
  );
}

/** 영양 성분표: 제품 표기 함량과 수분 제외 함량 */
export function NutritionTable({ ing }: { ing: Ingredients }) {
  const rows = NUTRIENT_ORDER.filter((k) => ing.asFed[k] !== undefined || ing.dryMatter[k] !== undefined);
  return (
    <table className="w-full text-sm tabular">
      <thead>
        <tr className="text-xs text-muted">
          <th className="py-2 text-left font-medium">성분</th>
          <th className="py-2 text-right font-medium">제품 표기</th>
          <th className="py-2 text-right font-medium">수분 제외</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {rows.map((k) => (
          <tr key={k}>
            <td className="py-2">{NUTRIENT_LABEL[k]}</td>
            <td className="py-2 text-right">{fmtPct(ing.asFed[k])}</td>
            <td className="py-2 text-right font-bold">{k === "moisture" ? "-" : fmtPct(ing.dryMatter[k])}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
