"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LEVEL_LABEL, recommend, type RecRow } from "@/lib/recommend";
import { sizedImage } from "@/lib/image";
import { loadCompareIndex } from "./CompareBoard";
import { useActivePet } from "./petStore";
import { PawIcon } from "./Icons";
import { CatFace, DogFace, DogSamoyed } from "./CuteIcons";

const LEVEL_TONE = { good: "bg-mint-soft text-mint", ok: "bg-butter-soft text-butter", meh: "bg-surface-2 text-muted" } as const;

/** 홈: 마이펫 맞춤 추천 (등록 전에는 등록 안내) */
export function PetPick() {
  const pet = useActivePet();
  const [index, setIndex] = useState<Record<string, RecRow> | null>(null);
  useEffect(() => {
    if (pet) loadCompareIndex().then((x) => setIndex(x as unknown as Record<string, RecRow>));
  }, [pet]);

  if (!pet) {
    return (
      <Link href="/my-pet/" className="flex items-center gap-4 rounded-3xl bg-lilac-soft p-5">
        <span className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white text-lilac">
          <DogSamoyed className="h-12 w-12" />
          <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-brand text-white">
            <PawIcon className="h-4 w-4" />
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="text-xs font-extrabold text-lilac">마이펫 맞춤 추천</span>
          <b className="block text-[17px] leading-snug">우리 아이 정보를 알려 주면 맞는 사료를 골라 드려요</b>
          <span className="mt-0.5 block text-[13px] text-muted">나이·알레르기·체형·건강 고민 · 하루 급여량까지</span>
        </span>
      </Link>
    );
  }

  const fits = index ? recommend(pet, index).fits.slice(0, 3) : [];
  return (
    <section>
      <div className="mb-3 flex items-end justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-lilac-soft text-lilac">
            {pet.species === "dog" ? <DogFace className="h-8 w-8" /> : <CatFace className="h-8 w-8" />}
          </span>
          <h2 className="text-[19px] leading-snug font-extrabold tracking-tight">
            <span className="text-lilac">{pet.name}</span>에게 맞는 사료
          </h2>
        </div>
        <Link href="/my-pet/" className="pb-0.5 text-[13px] text-muted hover:text-ink">
          전체보기
        </Link>
      </div>
      {index && !fits.length ? (
        <p className="rounded-2xl bg-surface-2 p-5 text-center text-sm text-muted">조건에 맞는 사료가 아직 없어요. 상품이 늘어나면 바로 채워져요.</p>
      ) : (
        <div className="grid grid-cols-3 gap-3">
          {fits.map((f) => (
            <Link key={f.id} href={`/p/${f.id}/`} className="group block">
              <div className="overflow-hidden rounded-2xl bg-surface-2">
                {f.row.image && (
                  // eslint-disable-next-line @next/next/no-img-element -- 정적 사이트라 원본 썸네일을 그대로 쓴다
                  <img src={sizedImage(f.row.image, "sm")} alt="" className="aspect-square w-full object-contain mix-blend-multiply dark:mix-blend-normal" />
                )}
              </div>
              <span className={`mt-2 inline-block rounded-full px-2 py-0.5 text-[11px] font-black ${LEVEL_TONE[f.level]}`}>{LEVEL_LABEL[f.level]}</span>
              <p className="mt-1 truncate text-[13px] font-extrabold">{f.row.brand}</p>
              <p className="line-clamp-2 text-xs leading-snug text-muted group-hover:underline">{f.reasons[0] ?? f.row.name}</p>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
