import { VERDICT_LABEL, type Verdict } from "@/lib/stats";

const STYLE: Record<Verdict, string> = {
  low: "bg-low-bg text-low",
  normal: "bg-normal-bg text-normal",
  high: "bg-high-bg text-high",
  collecting: "bg-surface-2 text-muted",
};

const ICON: Record<Verdict, string> = { low: "🔥 ", normal: "", high: "", collecting: "" };

export function VerdictBadge({ verdict, small }: { verdict: Verdict; small?: boolean }) {
  return (
    <span
      className={`${STYLE[verdict]} inline-block rounded-md font-bold ${small ? "px-1.5 py-0.5 text-[11px]" : "px-2.5 py-1 text-sm"}`}
    >
      {ICON[verdict]}
      {VERDICT_LABEL[verdict]}
    </span>
  );
}

/** 상품 상세의 큰 판정 카드 (채찍단식 "저점도달" 박스) */
export function VerdictCard({ verdict, note }: { verdict: Verdict; note: string }) {
  const tone: Record<Verdict, string> = {
    low: "border-low bg-low-bg text-low",
    normal: "border-normal bg-normal-bg text-normal",
    high: "border-high bg-high-bg text-high",
    collecting: "border-line bg-surface-2 text-muted",
  };
  const emoji: Record<Verdict, string> = { low: "🔥", normal: "🙂", high: "⏳", collecting: "📈" };
  return (
    <div className={`flex flex-col items-center justify-center gap-1 rounded-2xl border-2 p-4 text-center ${tone[verdict]}`}>
      <span className="text-3xl">{emoji[verdict]}</span>
      <span className="text-lg font-extrabold">{VERDICT_LABEL[verdict]}</span>
      <span className="text-xs opacity-80">{note}</span>
    </div>
  );
}
