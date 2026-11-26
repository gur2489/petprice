"use client";

import Link from "next/link";
import { dailyKcal } from "@/lib/recommend";
import { dailyAmounts, type Energy } from "@/lib/energy";
import type { Nutrient } from "@/lib/nutrition";
import { useActivePet } from "./petStore";

type Values = Partial<Record<Nutrient, number>>;

/**
 * 상품 상세: 마이펫 아이가 이 사료로 하루를 먹으면 몇 g을 먹고, 그 안에 단백질·지방이 몇 g 드는지.
 * (사람 단백질 '1회 섭취당 g'처럼 체감되는 양. 하루 열량은 급여량 계산기와 같은 식을 쓴다)
 */
export function PetDaily({ energy, asFed, food }: { energy: Energy | null; asFed: Values; food: boolean }) {
  const pet = useActivePet();
  if (!food || !energy || asFed.protein === undefined) return null;
  const kcal = pet ? dailyKcal(pet) : null;
  if (!pet || !kcal) {
    return (
      <p className="mt-4 rounded-2xl bg-surface-2 p-3.5 text-sm leading-relaxed text-muted">
        <Link href="/my-pet/" className="font-bold text-brand">
          마이펫
        </Link>
        에 아이 몸무게를 넣으면, 이 사료로 하루에 단백질·지방을 몇 g 먹게 되는지 보여 드려요.
      </p>
    );
  }
  const d = dailyAmounts(kcal, energy.kcal, asFed);
  const items: [string, number | undefined][] = [
    ["단백질", d.protein],
    ["지방", d.fat],
    ["탄수화물", d.carbs],
  ];
  return (
    <div className="mt-4 rounded-2xl bg-lilac-soft p-4">
      <p className="text-[15px] font-extrabold">
        {pet.name || "우리 아이"} 하루 기준 <span className="text-[13px] font-semibold text-muted">({pet.weight}kg · 하루 약 {kcal.toLocaleString("ko-KR")}kcal)</span>
      </p>
      <p className="mt-1 text-[13px] text-muted">
        이 사료로 하루 약 <b className="text-ink tabular">{d.grams}g</b>을 먹으면
      </p>
      <dl className="mt-2.5 grid grid-cols-3 gap-2 tabular">
        {items.map(([label, v]) => (
          <div key={label} className="rounded-xl bg-surface px-2 py-2 text-center">
            <dt className="text-[11px] font-semibold text-muted">{label}</dt>
            <dd className="text-[17px] leading-tight font-black">{v === undefined ? "-" : `${v < 10 ? v.toFixed(1) : Math.round(v)}g`}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-[11px] leading-relaxed text-muted">
        하루 열량은 몸무게·나이·중성화·체형으로 계산한 참고값이에요{energy.calculated ? ". 사료 열량은 표기가 없어 보증성분으로 계산했어요" : ""}. 실제 급여량은 체중 변화를 보며 조절해 주세요.
      </p>
    </div>
  );
}
