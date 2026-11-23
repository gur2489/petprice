"use client";

import { useState } from "react";

type Values = { protein?: number; fat?: number; carbs?: number };

/** 단백질·지방·탄수화물 큰 숫자. 수분 제외(비교용)와 포장 표기(100g당)를 전환한다. */
export function NutritionGlance({ asFed, dryMatter, moisture }: { asFed: Values; dryMatter: Values; moisture?: number }) {
  const [mode, setMode] = useState<"dm" | "fed">("dm");
  const v = mode === "fed" ? asFed : dryMatter;
  const unit = mode === "fed" ? "g" : "%";
  const tiles: [string, number | undefined, boolean][] = [
    ["단백질", v.protein, true],
    ["지방", v.fat, false],
    ["탄수화물", v.carbs, false],
  ];
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-full bg-surface-2 p-1 text-[13px] font-bold">
          {(
            [
              ["dm", "수분 제외"],
              ["fed", "100g당"],
            ] as const
          ).map(([k, label]) => (
            <button key={k} onClick={() => setMode(k)} className={`rounded-full px-3.5 py-1.5 ${mode === k ? "bg-accent text-on-accent" : "text-muted"}`}>
              {label}
            </button>
          ))}
        </div>
        <span className="text-xs text-muted">
          {mode === "fed" ? `제품 100g에 든 양${moisture !== undefined ? ` · 수분 ${moisture}%` : ""}` : "사료끼리 비교할 때 쓰는 값"}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {tiles.map(([label, value, main]) => (
          <div key={label} className={`rounded-2xl px-3 py-3.5 ${main ? "bg-brand-soft" : "bg-surface-2"}`}>
            <p className={`text-[13px] font-semibold ${main ? "text-brand" : "text-muted"}`}>{label}</p>
            <p className="mt-0.5 text-[28px] leading-none font-black tracking-tight tabular">
              {value === undefined ? "-" : +value.toFixed(1)}
              <span className="ml-0.5 text-base font-bold">{unit}</span>
            </p>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">탄수화물은 성분표의 다른 값으로 계산한 추정치예요.</p>
    </div>
  );
}
