import type { Product } from "@/lib/data";

/** 성분으로 붙이는 짧은 태그 (수분 제외 기준). 앞에서부터 최대 n개. */
export function productTags(p: Product, n = 2): { label: string; tone: string }[] {
  const dm = p.ing?.dryMatter;
  const tags: { label: string; tone: string }[] = [];
  if (dm?.protein !== undefined && dm.protein >= 38) tags.push({ label: "고단백", tone: "bg-brand-soft text-brand" });
  if (dm?.carbs !== undefined && dm.carbs <= 25) tags.push({ label: "저탄수", tone: "bg-lilac-soft text-lilac" });
  if (dm?.fat !== undefined && dm.fat <= 13) tags.push({ label: "저지방", tone: "bg-sky-soft text-sky" });
  if (p.grainFree) tags.push({ label: "그레인프리", tone: "bg-mint-soft text-mint" });
  return tags.slice(0, n);
}

export function Tags({ p, n = 2 }: { p: Product; n?: number }) {
  const tags = productTags(p, n);
  if (!tags.length) return null;
  return (
    <span className="flex flex-wrap gap-1">
      {tags.map((t) => (
        <span key={t.label} className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold ${t.tone}`}>
          {t.label}
        </span>
      ))}
    </span>
  );
}
