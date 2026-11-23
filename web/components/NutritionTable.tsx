import { NUTRIENT_LABEL, NUTRIENT_ORDER, fmtPct, type Ingredients } from "@/lib/nutrition";

/** 성분 구성 색 (색약 구분 검증한 비교표 색과 같은 세 가지 + 회색 '기타') */
const PARTS = [
  { label: "단백질", color: "var(--s1)", get: (d: Ingredients["dryMatter"]) => d.protein },
  { label: "지방", color: "var(--s2)", get: (d: Ingredients["dryMatter"]) => d.fat },
  { label: "탄수화물", color: "var(--s3)", get: (d: Ingredients["dryMatter"]) => d.carbs },
  { label: "섬유·회분", color: "var(--muted)", get: (d: Ingredients["dryMatter"]) => ((d.fiber ?? 0) + (d.ash ?? 0)) || undefined },
];

/** 수분 제외 기준 성분 구성 막대 (조각 사이 2px 틈, 범례에 값을 같이 적는다) */
export function MacroBar({ ing }: { ing: Ingredients }) {
  const parts = PARTS.map((p) => ({ ...p, v: p.get(ing.dryMatter) ?? 0 })).filter((p) => p.v > 0);
  const total = parts.reduce((a, b) => a + b.v, 0);
  if (!total) return null;
  return (
    <div>
      <div className="flex h-3.5 gap-[2px] overflow-hidden rounded-full" role="img" aria-label="수분 제외 성분 구성">
        {parts.map((p) => (
          <div key={p.label} style={{ width: `${(p.v / total) * 100}%`, background: p.color }} title={`${p.label} ${+p.v.toFixed(1)}%`} />
        ))}
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[13px] tabular sm:grid-cols-4">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: p.color }} />
            <span className="text-muted">{p.label}</span>
            <b className="ml-auto sm:ml-1">{+p.v.toFixed(1)}%</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 영양 성분표: 제품 표기 함량과 수분 제외 함량 */
export function NutritionTable({ ing }: { ing: Ingredients }) {
  const rows = NUTRIENT_ORDER.filter((k) => ing.asFed[k] !== undefined || ing.dryMatter[k] !== undefined);
  return (
    <table className="w-full text-[15px] tabular">
      <thead>
        <tr className="text-xs text-muted">
          <th className="pb-2 text-left font-medium">성분</th>
          <th className="pb-2 text-right font-medium">포장 표기</th>
          <th className="pb-2 text-right font-medium">수분 제외</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((k) => (
          <tr key={k} className="border-t border-line">
            <td className="py-2.5 text-muted">{NUTRIENT_LABEL[k]}</td>
            <td className="py-2.5 text-right">{fmtPct(ing.asFed[k])}</td>
            <td className="py-2.5 text-right font-bold">{k === "moisture" ? "-" : fmtPct(ing.dryMatter[k])}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
