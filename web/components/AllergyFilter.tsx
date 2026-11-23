"use client";

import Link from "next/link";
import { useState } from "react";
import { ALLERGENS, ALLERGEN_LABEL, josa, type AllergenKey } from "@/lib/allergens";
import { useActivePet } from "./petStore";

type Item = { id: string; allergens: AllergenKey[] | null; node: React.ReactNode };

/** 피할 원료를 고르면 그 원료가 든 상품을 목록에서 뺀다. 마이펫에 등록한 알레르기가 있으면 처음부터 적용한다. */
export function AllergyFilterList({ items }: { items: Item[] }) {
  const pet = useActivePet();
  // null 이면 마이펫 설정을 따른다. 사용자가 칩을 누르면 그때부터 직접 고른 값을 쓴다.
  const [picked, setPicked] = useState<AllergenKey[] | null>(null);
  const avoid = picked ?? pet?.avoid ?? [];
  const fromPet = picked === null && !!pet?.avoid.length;

  const toggle = (k: AllergenKey) => setPicked(avoid.includes(k) ? avoid.filter((x) => x !== k) : [...avoid, k]);
  const shown = avoid.length ? items.filter((x) => x.allergens && !avoid.some((a) => x.allergens!.includes(a))) : items;
  const unknown = avoid.length ? items.filter((x) => !x.allergens).length : 0;

  return (
    <div>
      <div className="rounded-2xl bg-surface-2 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-extrabold">피할 원료 빼고 보기</p>
          {avoid.length > 0 && (
            <button onClick={() => setPicked([])} className="text-xs font-semibold text-muted">
              초기화
            </button>
          )}
        </div>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {/* 고른 원료를 앞으로 */}
          {[...ALLERGENS].sort((a, b) => Number(avoid.includes(b.key)) - Number(avoid.includes(a.key))).map((a) => {
            const on = avoid.includes(a.key);
            return (
              <button
                key={a.key}
                onClick={() => toggle(a.key)}
                aria-pressed={on}
                className={`rounded-full px-3 py-1.5 text-[13px] font-bold ${on ? "bg-ink text-bg line-through decoration-2" : "bg-surface text-ink"}`}
              >
                {a.label}
              </button>
            );
          })}
        </div>
        {fromPet && (
          <p className="mt-2 text-xs text-muted">
            <b className="text-brand">{pet!.name}</b> 마이펫 설정대로 {josa(pet!.avoid.map((a) => ALLERGEN_LABEL[a]).join("·"), "을/를")} 뺐어요.
          </p>
        )}
        {avoid.length > 0 && (
          <p className="mt-2 text-xs text-muted">
            {josa(avoid.map((a) => ALLERGEN_LABEL[a]).join("·"), "이/가")} 없는 사료 <b className="text-ink">{shown.length}개</b>
            {unknown > 0 && ` · 원료 정보가 없는 ${unknown}개는 뺐어요`}. 원료 이름으로만 판단해요.
          </p>
        )}
      </div>

      {shown.length ? (
        <ul className="divide-y divide-line">
          {shown.map((x) => (
            <li key={x.id}>{x.node}</li>
          ))}
        </ul>
      ) : (
        <div className="py-10 text-center text-sm text-muted">
          조건에 맞는 사료가 아직 없어요.
          <br />
          쿠팡 상품이 더 연결되면 늘어나요.
          {!pet && (
            <div className="mt-3">
              <Link href="/my-pet/" className="font-bold text-brand">
                마이펫 등록하고 맞춤 추천 받기 ›
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
