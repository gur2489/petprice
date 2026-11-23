"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { evaluate, LEVEL_LABEL, dailyKcal, type RecRow } from "@/lib/recommend";
import { petStageName } from "@/lib/lifestage";
import { loadCompareIndex } from "./CompareBoard";
import { useActivePet } from "./petStore";
import { PawIcon } from "./Icons";

const LEVEL_TONE = { good: "bg-mint-soft text-mint", ok: "bg-butter-soft text-butter", meh: "bg-surface-2 text-muted" } as const;

/** 상품 상세: 마이펫에게 맞는지 한눈에 */
export function PetFit({ id }: { id: string }) {
  const pet = useActivePet();
  const [row, setRow] = useState<RecRow | null>(null);
  useEffect(() => {
    if (pet) loadCompareIndex().then((idx) => setRow((idx[id] as unknown as RecRow) ?? null));
  }, [pet, id]);

  if (!pet) {
    return (
      <Link href="/my-pet/" className="flex items-center gap-3 rounded-2xl bg-lilac-soft px-4 py-3.5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-lilac">
          <PawIcon className="h-6 w-6" />
        </span>
        <span className="min-w-0 flex-1">
          <b className="block text-[15px]">우리 아이에게 맞을까?</b>
          <span className="text-[13px] text-muted">마이펫을 등록하면 연령·알레르기·체형에 맞는지 알려 드려요</span>
        </span>
        <span className="text-lilac" aria-hidden>
          ›
        </span>
      </Link>
    );
  }
  if (!row) return null;

  const r = evaluate(pet, id, row);
  const head = (body: React.ReactNode, tone: string) => (
    <div className={`rounded-2xl px-4 py-3.5 ${tone}`}>
      <p className="text-[13px] font-bold opacity-80">
        {pet.name} ({pet.species === "dog" ? "강아지" : "고양이"} · {petStageName(pet.species, pet.years * 12 + pet.months)})
      </p>
      {body}
    </div>
  );

  if (!r) return head(<p className="mt-1 text-[15px] font-extrabold">{pet.species === "dog" ? "고양이" : "강아지"}용 상품이에요</p>, "bg-surface-2");
  if ("why" in r) {
    const msg =
      r.why === "allergy"
        ? `피하는 원료(${r.detail})가 들어 있어요`
        : r.why === "stage"
          ? `${r.detail}이라 지금 나이에는 맞지 않아요`
          : "원료 정보가 없어 알레르기를 확인할 수 없어요";
    return head(<p className="mt-1 text-[15px] font-extrabold text-low">⚠ {msg}</p>, "bg-low-bg");
  }
  const kcal = dailyKcal(pet);
  return head(
    <>
      <p className="mt-1 flex items-center gap-2">
        <span className={`rounded-full px-2.5 py-0.5 text-sm font-black ${LEVEL_TONE[r.level]}`}>{LEVEL_LABEL[r.level]}</span>
        {r.grams && kcal && (
          <span className="text-[13px] text-muted">
            하루 약 <b className="text-ink">{r.grams}g</b> ({kcal}kcal)
          </span>
        )}
      </p>
      <ul className="mt-2 space-y-1 text-[13px]">
        {r.reasons.map((x) => (
          <li key={x} className="flex gap-1.5">
            <span className="text-mint">✓</span>
            {x}
          </li>
        ))}
        {r.cautions.map((x) => (
          <li key={x} className="flex gap-1.5">
            <span className="text-butter">!</span>
            {x}
          </li>
        ))}
      </ul>
      <Link href="/my-pet/" className="mt-2 inline-block text-xs font-bold text-muted">
        {pet.name}에게 맞는 다른 사료 보기 ›
      </Link>
    </>,
    "bg-surface-2",
  );
}
