"use client";

import { useState } from "react";

type Values = { protein?: number; fat?: number; carbs?: number };

/** 영양성분 한눈에: 단백질·지방·탄수화물을 큰 숫자로. 100g당(제품 표기)과 수분 제외를 전환한다. */
export function NutritionGlance({ asFed, dryMatter, moisture }: { asFed: Values; dryMatter: Values; moisture?: number }) {
  const [mode, setMode] = useState<"fed" | "dm">("fed");
  const v = mode === "fed" ? asFed : dryMatter;
  const cell = (label: string, value: number | undefined, accent?: boolean) => (
    <div className={`rounded-xl p-3 text-center ${accent ? "bg-brand-soft" : "bg-surface-2"}`}>
      <p className="text-xs text-muted">{label}</p>
      <p className={`mt-1 text-2xl font-black tabular ${accent ? "text-brand" : ""}`}>
        {value === undefined ? "-" : +value.toFixed(1)}
        <span className="text-sm font-bold">{mode === "fed" ? "g" : "%"}</span>
      </p>
    </div>
  );
  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <div className="inline-flex rounded-full bg-surface-2 p-1 text-xs font-semibold">
          {(
            [
              ["fed", "100g당"],
              ["dm", "수분 제외"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setMode(k)}
              className={`rounded-full px-3 py-1 ${mode === k ? "bg-accent text-on-accent" : "text-muted"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="text-[11px] text-muted">
          {mode === "fed" ? `제품 100g에 든 양${moisture !== undefined ? ` (수분 ${moisture}%)` : ""}` : "수분을 뺀 비율 · 사료끼리 비교할 때"}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {cell("탄수화물", v.carbs)}
        {cell("단백질", v.protein, true)}
        {cell("지방", v.fat)}
      </div>
      <p className="mt-2 text-[11px] text-muted">탄수화물은 성분표의 다른 값으로 계산한 추정치예요.</p>
    </div>
  );
}
