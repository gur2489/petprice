"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ALLERGENS, ALLERGEN_LABEL, josa, type AllergenKey } from "@/lib/allergens";
import { COND, CONDS, facetsOf, type Cond, type Facets } from "@/lib/filter-conds";
import type { Product } from "@/lib/data";
import { track } from "@/lib/analytics";
import { useActivePet } from "./petStore";
import { ProductRow } from "./ProductRow";

export type { Facets };
type Item = { id: string; allergens: AllergenKey[] | null; facets?: Facets; node: React.ReactNode };
/** 분류 전체 목록 파일 (/list-data/<분류>.json, app/list-data/[file]/route.ts) */
type ListData = { items: Product[]; order: Record<string, string[]> };

const STEP = 40;
const cache = new Map<string, Promise<ListData>>();
const loadList = (url: string) => {
  if (!cache.has(url)) cache.set(url, fetch(url).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))));
  return cache.get(url)!;
};

/**
 * 목록 거르기: 조건 칩(고단백·저탄수…) + 피할 원료.
 * 마이펫에 등록한 알레르기가 있으면 처음부터 적용한다.
 * dataUrl 이 있으면(분류 화면) 거를 때 이 페이지 40개가 아니라 분류 전체에서 거른다 (2026-12-01: 퍼피 사료가 118개인데 1페이지 8개만 보였다).
 * available 은 분류 전체 기준으로 맞는 상품이 있는 조건, footer 는 거르지 않을 때만 보이는 페이지 번호.
 */
export function AllergyFilterList({
  items,
  young = "퍼피·키튼",
  noun = "사료",
  dataUrl,
  sort = "popular",
  available: availableProp,
  footer,
}: {
  items: Item[];
  young?: string;
  noun?: string;
  dataUrl?: string;
  sort?: string;
  available?: Cond[];
  footer?: React.ReactNode;
}) {
  const pet = useActivePet();
  // null 이면 마이펫 설정을 따른다. 사용자가 칩을 누르면 그때부터 직접 고른 값을 쓴다.
  const [picked, setPicked] = useState<AllergenKey[] | null>(null);
  const [conds, setConds] = useState<Cond[]>([]);
  const [open, setOpen] = useState(false);
  const [full, setFull] = useState<Item[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [limit, setLimit] = useState(STEP);
  const avoid = picked ?? pet?.avoid ?? [];
  const fromPet = picked === null && !!pet?.avoid.length;
  // 맞는 상품이 하나도 없는 조건은 칩을 보이지 않는다 (2026-12-01: 영양제·간식은 성분표가 없어 고단백·저탄수 등을 눌러도 아무것도 안 나왔다)
  const available = availableProp ?? CONDS.filter((c) => items.some((x) => x.facets && COND[c].test(x.facets)));
  const hasFacets = available.length > 0;
  const filtering = avoid.length > 0 || conds.length > 0;

  // 거르기 시작하면 분류 전체 목록을 한 번 받아 온다 (페이지에는 40개만 들어 있다)
  useEffect(() => {
    if (!filtering || !dataUrl || full || failed) return;
    let live = true;
    loadList(dataUrl)
      .then((d) => {
        if (!live) return;
        const byId = new Map(d.items.map((p) => [p.id, p]));
        const ids = d.order[sort] ?? d.order.popular;
        setFull(
          ids
            .map((id) => byId.get(id))
            .filter((p): p is Product => !!p)
            .map((p) => ({ id: p.id, allergens: p.allergens, facets: facetsOf(p), node: <ProductRow p={p} /> })),
        );
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [filtering, dataUrl, full, failed, sort]);
  useEffect(() => setLimit(STEP), [conds, picked]);

  const base = filtering && full ? full : items;
  const loading = filtering && !!dataUrl && !full && !failed;

  const toggle = (k: AllergenKey) => setPicked(avoid.includes(k) ? avoid.filter((x) => x !== k) : [...avoid, k]);
  const toggleCond = (c: Cond) => {
    setConds((cur) => (cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c]));
    track("list_filter", { condition: c });
  };
  const shown = base.filter(
    (x) =>
      (!avoid.length || (x.allergens && !avoid.some((a) => x.allergens!.includes(a)))) && (!conds.length || (x.facets && conds.every((c) => COND[c].test(x.facets!)))),
  );
  const unknown = avoid.length ? base.filter((x) => !x.allergens).length : 0;
  const allergyOpen = open || avoid.length > 0;

  return (
    <div>
      {hasFacets && (
        <div className="-mx-5 flex gap-1.5 overflow-x-auto px-5 pb-2.5 [scrollbar-width:none]" role="group" aria-label="조건으로 거르기">
          {available.map((c) => {
            const on = conds.includes(c);
            return (
              <button
                key={c}
                type="button"
                onClick={() => toggleCond(c)}
                aria-pressed={on}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-[13px] font-bold ${on ? "border-brand bg-brand-soft text-brand" : "border-line bg-surface text-ink"}`}
              >
                {on && "✓ "}
                {COND[c].label(young)}
              </button>
            );
          })}
        </div>
      )}

      <div className="rounded-2xl bg-surface-2 px-3.5 py-3">
        <div className="flex items-center justify-between gap-2">
          <button type="button" onClick={() => setOpen(!allergyOpen)} aria-expanded={allergyOpen} className="flex items-center gap-1.5 text-sm font-extrabold">
            피할 원료 빼고 보기
            {avoid.length > 0 && <span className="rounded-full bg-ink px-1.5 text-[11px] text-bg">{avoid.length}</span>}
            <svg viewBox="0 0 20 20" className={`h-4 w-4 text-muted transition-transform ${allergyOpen ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
              <path d="M5 8l5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          {filtering && (
            <button
              onClick={() => {
                setPicked([]);
                setConds([]);
              }}
              className="text-xs font-semibold text-muted"
            >
              초기화
            </button>
          )}
        </div>
        {allergyOpen && (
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
        )}
        {fromPet && (
          <p className="mt-2 text-xs text-muted">
            <b className="text-brand">{pet!.name}</b> 마이펫 설정대로 {josa(pet!.avoid.map((a) => ALLERGEN_LABEL[a]).join("·"), "을/를")} 뺐어요.
          </p>
        )}
        {filtering && (
          <p className="mt-2 text-xs text-muted">
            {avoid.length > 0 && `${josa(avoid.map((a) => ALLERGEN_LABEL[a]).join("·"), "이/가")} 없는 `}
            {dataUrl && !failed && "전체 "}
            {noun} <b className="text-ink">{loading ? "찾는 중…" : `${shown.length}개`}</b>
            {!loading && unknown > 0 && ` · 원료 정보가 없는 ${unknown}개는 뺐어요`}. {avoid.length > 0 && "원료 이름으로만 판단해요."}
            {failed && " (전체 목록을 받지 못해 이 페이지 안에서만 걸렀어요)"}
          </p>
        )}
      </div>

      {shown.length ? (
        <>
          <ul className="divide-y divide-line">
            {(filtering ? shown.slice(0, limit) : shown).map((x) => (
              <li key={x.id}>{x.node}</li>
            ))}
          </ul>
          {filtering && shown.length > limit && (
            <button
              type="button"
              onClick={() => setLimit(limit + STEP)}
              className="mt-1 block w-full rounded-2xl border border-line py-3.5 text-center text-[15px] font-bold hover:border-ink"
            >
              더 보기 ({(shown.length - limit).toLocaleString()}개 남음)
            </button>
          )}
        </>
      ) : loading ? (
        <p className="py-10 text-center text-sm text-muted">분류 전체에서 찾고 있어요…</p>
      ) : (
        <div className="py-10 text-center text-sm text-muted">
          조건에 맞는 {josa(noun, "이/가")} 아직 없어요.
          <br />
          조건을 줄이거나, 쿠팡 상품이 더 연결되면 늘어나요.
          {!pet && (
            <div className="mt-3">
              <Link href="/my-pet/" className="font-bold text-brand">
                마이펫 등록하고 맞춤 추천 받기 ›
              </Link>
            </div>
          )}
        </div>
      )}
      {/* 거르는 동안에는 분류 전체 결과를 한 화면에 보여 주므로 페이지 번호를 숨긴다 */}
      {!filtering && footer}
    </div>
  );
}
