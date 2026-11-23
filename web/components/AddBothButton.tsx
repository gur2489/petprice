"use client";

import { setCompare, useCompare } from "./CompareButton";

/** 비교 페이지: 두 상품을 비교함에 한 번에 담는다 */
export function AddBothButton({ ids }: { ids: string[] }) {
  const cur = useCompare();
  const all = ids.every((id) => cur.includes(id));
  return (
    <button
      type="button"
      onClick={() => setCompare(all ? cur.filter((x) => !ids.includes(x)) : ids)}
      className={`w-full rounded-2xl py-3.5 text-[15px] font-extrabold ${all ? "bg-accent text-on-accent" : "border border-line bg-surface"}`}
    >
      {all ? "✓ 비교함에 담겨 있어요" : "⇄ 두 사료 비교함에 담기"}
    </button>
  );
}
