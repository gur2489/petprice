"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, COMMUNITY_ON, petLabel, timeAgo, useMe } from "@/lib/community";
import { petMonths } from "@/lib/recommend";
import { useActivePet } from "../petStore";
import { LoginNeeded, Pick, ReportButton } from "./Bits";

type Liking = "good" | "ok" | "bad";
type Stool = "good" | "soft" | "bad";
type Review = {
  id: number;
  nickname: string;
  liking: Liking;
  stool: Stool;
  allergy: number;
  body: string;
  pet_species: string | null;
  pet_months: number | null;
  pet_size: string | null;
  hidden: number;
  updated_at: string;
  mine: boolean;
};
type Summary = { n: number; liking: Record<Liking, number>; stool: Record<Stool, number>; allergy: number };

const LIKING: Record<Liking, [string, string]> = { good: ["잘 먹어요", "bg-mint"], ok: ["보통이에요", "bg-butter"], bad: ["안 먹어요", "bg-low"] };
const STOOL: Record<Stool, [string, string]> = { good: ["변 좋아요", "bg-mint"], soft: ["조금 물러요", "bg-butter"], bad: ["설사했어요", "bg-low"] };
const CHIP: Record<string, string> = { "bg-mint": "bg-mint-soft text-mint", "bg-butter": "bg-butter-soft text-butter", "bg-low": "bg-low-bg text-low" };

/** 막대 하나: 세 갈래 비율 (조각 사이 2px 틈, 범례에 숫자) */
function Split<T extends string>({ title, counts, labels }: { title: string; counts: Record<T, number>; labels: Record<T, [string, string]> }) {
  const keys = Object.keys(labels) as T[];
  const total = keys.reduce((s, k) => s + counts[k], 0) || 1;
  return (
    <div>
      <p className="mb-1.5 text-sm font-bold">{title}</p>
      <div className="flex h-3 gap-[2px] overflow-hidden rounded-full bg-surface-2">
        {keys.map((k) => (counts[k] ? <div key={k} className={labels[k][1]} style={{ width: `${(counts[k] / total) * 100}%` }} /> : null))}
      </div>
      <p className="mt-1.5 flex flex-wrap gap-x-3 text-[13px] tabular">
        {keys.map((k) => (
          <span key={k} className="flex items-center gap-1">
            <span className={`h-2.5 w-2.5 rounded-full ${labels[k][1]}`} />
            {labels[k][0]} <b>{Math.round((counts[k] / total) * 100)}%</b>
          </span>
        ))}
      </p>
    </div>
  );
}

function Form({ productId, mine, onSaved, onCancel }: { productId: string; mine: Review | null; onSaved: () => void; onCancel: () => void }) {
  const pet = useActivePet();
  const [liking, setLiking] = useState<Liking | null>(mine?.liking ?? null);
  const [stool, setStool] = useState<Stool | null>(mine?.stool ?? null);
  const [allergy, setAllergy] = useState(!!mine?.allergy);
  const [body, setBody] = useState(mine?.body ?? "");
  const [withPet, setWithPet] = useState(true);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!liking || !stool) return setErr("잘 먹는지와 변 상태를 골라 주세요");
    setBusy(true);
    setErr("");
    try {
      await api("/api/reviews", {
        method: "POST",
        body: {
          productId,
          liking,
          stool,
          allergy,
          body,
          pet: withPet && pet ? { species: pet.species, months: petMonths(pet), size: pet.size } : null,
        },
      });
      onSaved();
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };

  return (
    <div className="space-y-4 rounded-2xl bg-surface-2 p-4">
      <div>
        <p className="mb-2 text-sm font-bold">잘 먹나요?</p>
        <Pick value={liking} onChange={setLiking} options={(Object.keys(LIKING) as Liking[]).map((k) => [k, LIKING[k][0], `${CHIP[LIKING[k][1]]} ring-2 ring-current`])} />
      </div>
      <div>
        <p className="mb-2 text-sm font-bold">먹고 난 뒤 변 상태는요?</p>
        <Pick value={stool} onChange={setStool} options={(Object.keys(STOOL) as Stool[]).map((k) => [k, STOOL[k][0], `${CHIP[STOOL[k][1]]} ring-2 ring-current`])} />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={allergy} onChange={(e) => setAllergy(e.target.checked)} className="h-4 w-4 accent-[var(--brand)]" />
        가려움·눈물 같은 반응이 있었어요
      </label>
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value.slice(0, 300))}
        rows={3}
        placeholder="한 줄 후기 (선택, 300자까지)"
        className="w-full rounded-xl bg-surface px-3.5 py-3 text-[15px] outline-none focus:ring-2 focus:ring-brand"
      />
      {pet ? (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={withPet} onChange={(e) => setWithPet(e.target.checked)} className="h-4 w-4 accent-[var(--brand)]" />
          아이 정보 함께 보이기 ({petLabel(pet.species, petMonths(pet), pet.size).join(" · ")})
        </label>
      ) : (
        <p className="text-xs text-muted">
          <Link href="/my-pet/" className="font-bold text-brand">
            마이펫
          </Link>
          을 등록하면 아이 나이·크기가 후기에 함께 보여서 다른 반려인에게 도움이 돼요.
        </p>
      )}
      {err && <p className="text-sm font-semibold text-low">{err}</p>}
      <div className="flex gap-2">
        <button type="button" disabled={busy} onClick={save} className="flex-1 rounded-2xl bg-brand py-3 font-extrabold text-white disabled:opacity-50">
          {mine ? "후기 고치기" : "후기 남기기"}
        </button>
        <button type="button" onClick={onCancel} className="rounded-2xl border border-line px-4 font-bold">
          취소
        </button>
      </div>
    </div>
  );
}

/** 상품 상세: 반려인 후기 (요약 + 목록 + 쓰기) */
export function ProductReviews({ productId }: { productId: string }) {
  const { me, loaded } = useMe();
  const [data, setData] = useState<{ summary: Summary; reviews: Review[] } | null>(null);
  const [writing, setWriting] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    api<{ summary: Summary; reviews: Review[] }>(`/api/reviews?productId=${productId}`)
      .then(setData)
      .catch((e) => setError((e as Error).message));
  }, [productId]);
  useEffect(() => {
    if (COMMUNITY_ON) load();
  }, [load]);

  if (!COMMUNITY_ON) return null;
  const mine = data?.reviews.find((r) => r.mine) ?? null;
  const s = data?.summary;

  return (
    <section className="border-t-[10px] border-surface-2 px-5 py-7">
      <div className="flex items-end justify-between gap-2">
        <div>
          <h2 className="text-[19px] font-extrabold tracking-tight">반려인 후기</h2>
          <p className="mt-0.5 text-[13px] text-muted">잘 먹는지, 변 상태는 어떤지 직접 먹여 본 후기예요</p>
        </div>
        {s && s.n > 0 && <span className="text-sm font-bold text-muted tabular">{s.n}개</span>}
      </div>

      {error && <p className="mt-4 text-sm text-muted">{error}</p>}
      {s && s.n > 0 && (
        <div className="mt-4 space-y-4 rounded-2xl bg-surface-2 p-4">
          <Split title="기호성" counts={s.liking} labels={LIKING} />
          <Split title="변 상태" counts={s.stool} labels={STOOL} />
          {s.allergy > 0 && <p className="text-[13px] text-muted">가려움·눈물 같은 반응이 있었다는 후기 {s.allergy}개</p>}
        </div>
      )}

      <div className="mt-4">
        {writing ? (
          me ? (
            <Form
              productId={productId}
              mine={mine}
              onSaved={() => {
                setWriting(false);
                load();
              }}
              onCancel={() => setWriting(false)}
            />
          ) : (
            <LoginNeeded what="후기를 쓰려면" />
          )
        ) : (
          <button
            type="button"
            onClick={() => setWriting(true)}
            disabled={!loaded}
            className="w-full rounded-2xl border-2 border-dashed border-brand/40 py-3.5 font-extrabold text-brand"
          >
            {mine ? "내 후기 고치기" : "✎ 우리 아이 후기 남기기"}
          </button>
        )}
      </div>

      {data && data.reviews.length === 0 && !writing && (
        <p className="mt-4 text-center text-sm text-muted">아직 후기가 없어요. 첫 후기를 남겨 주세요!</p>
      )}

      <ul className="mt-2 divide-y divide-line">
        {data?.reviews.map((r) => (
          <li key={r.id} className={`py-4 ${r.hidden ? "opacity-50" : ""}`}>
            <div className="flex items-center gap-2">
              <b className="text-sm">{r.nickname}</b>
              {petLabel(r.pet_species, r.pet_months, r.pet_size).map((x) => (
                <span key={x} className="rounded-md bg-lilac-soft px-1.5 py-0.5 text-[11px] font-bold text-lilac">
                  {x}
                </span>
              ))}
              <span className="ml-auto text-xs text-muted">{timeAgo(r.updated_at)}</span>
            </div>
            <p className="mt-2 flex flex-wrap gap-1.5">
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${CHIP[LIKING[r.liking][1]]}`}>{LIKING[r.liking][0]}</span>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${CHIP[STOOL[r.stool][1]]}`}>{STOOL[r.stool][0]}</span>
              {r.allergy ? <span className="rounded-full bg-low-bg px-2.5 py-0.5 text-xs font-bold text-low">반응 있었어요</span> : null}
              {r.hidden ? <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-bold text-muted">숨겨짐</span> : null}
            </p>
            {r.body && <p className="mt-2 whitespace-pre-wrap text-[15px] leading-relaxed">{r.body}</p>}
            <div className="mt-2 flex gap-3">
              {r.mine ? (
                <>
                  <button type="button" onClick={() => setWriting(true)} className="text-xs text-muted hover:text-ink">
                    고치기
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!confirm("후기를 지울까요?")) return;
                      await api(`/api/reviews/${r.id}`, { method: "DELETE" }).catch((e) => alert((e as Error).message));
                      load();
                    }}
                    className="text-xs text-muted hover:text-ink"
                  >
                    지우기
                  </button>
                </>
              ) : (
                me && <ReportButton type="review" id={r.id} />
              )}
            </div>
          </li>
        ))}
      </ul>

      <Link
        href={`/community/write/?board=qna&product=${productId}`}
        className="mt-3 block rounded-2xl bg-surface-2 py-3 text-center text-sm font-bold hover:bg-line"
      >
        이 사료에 대해 질문하기 ›
      </Link>
    </section>
  );
}
