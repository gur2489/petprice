import { VERDICT_LABEL, type Verdict } from "@/lib/stats";

const STYLE: Record<Verdict, string> = {
  low: "bg-low-bg text-low",
  normal: "bg-normal-bg text-normal",
  high: "bg-high-bg text-high",
  collecting: "bg-surface-2 text-muted",
};

export function VerdictBadge({ verdict, small }: { verdict: Verdict; small?: boolean }) {
  return (
    <span className={`${STYLE[verdict]} rounded-full font-semibold ${small ? "px-1.5 py-0.5 text-[11px]" : "px-2.5 py-1 text-sm"}`}>
      {verdict === "low" ? "🔥 " : ""}
      {VERDICT_LABEL[verdict]}
    </span>
  );
}
