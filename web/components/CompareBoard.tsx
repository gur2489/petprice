"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { sizedImage } from "@/lib/image";
import { COMPARE_MAX, setCompare, useCompare } from "./CompareButton";

export type CompareRow = {
  name: string;
  brand: string | null;
  category: string;
  image: string | null;
  link: string;
  dm: Record<string, number>;
  fed: Record<string, number>;
  top: string[];
  grainFree: boolean;
  kcal: number | null;
  sizes: string | null;
  origin: string | null;
  /** 쿠팡 가격 (기록이 없으면 null) */
  price: number | null;
  per100g: number | null;
};

let indexPromise: Promise<Record<string, CompareRow>> | null = null;
export function loadCompareIndex() {
  indexPromise ??= fetch("/compare-index.json")
    .then((r) => r.json())
    .catch(() => ({}));
  return indexPromise;
}

/** 담은 상품 목록 + 성분 색인 (불러오기 전에는 index 가 null) */
export function useCompareItems(ids: string[], enabled = true) {
  const [index, setIndex] = useState<Record<string, CompareRow> | null>(null);
  useEffect(() => {
    if (enabled && ids.length) loadCompareIndex().then(setIndex);
  }, [enabled, ids.length]);
  return { index, items: ids.map((id) => ({ id, row: index?.[id] })).filter((x) => !index || x.row) };
}

type Item = { id: string; row: CompareRow | undefined };

/** 숫자 지표: [키, 이름, 더 좋은 쪽, 기본으로 보일지] — 성분은 수분 제외 기준 */
type Metric = { key: string; label: string; better: "high" | "low" | null; main: boolean; get: (r: CompareRow) => number | null | undefined; fmt: (v: number) => string };
const pct = (v: number) => `${+v.toFixed(1)}%`;
const won = (v: number) => `${v.toLocaleString("ko-KR")}원`;
const METRICS: Metric[] = [
  { key: "protein", label: "단백질", better: "high", main: true, get: (r) => r.dm.protein, fmt: pct },
  { key: "fat", label: "지방", better: null, main: true, get: (r) => r.dm.fat, fmt: pct },
  { key: "carbs", label: "탄수화물", better: "low", main: true, get: (r) => r.dm.carbs, fmt: pct },
  { key: "fiber", label: "조섬유", better: null, main: false, get: (r) => r.dm.fiber, fmt: pct },
  { key: "ash", label: "조회분", better: null, main: false, get: (r) => r.dm.ash, fmt: pct },
  { key: "calcium", label: "칼슘", better: null, main: false, get: (r) => r.dm.calcium, fmt: pct },
  { key: "phosphorus", label: "인", better: null, main: false, get: (r) => r.dm.phosphorus, fmt: pct },
  { key: "price", label: "쿠팡 가격", better: "low", main: true, get: (r) => r.price, fmt: won },
  { key: "per100g", label: "100g당", better: "low", main: true, get: (r) => r.per100g, fmt: won },
  { key: "kcal", label: "칼로리", better: null, main: false, get: (r) => r.kcal, fmt: (v) => `${v.toLocaleString()}kcal/kg` },
];
/** 글자 지표 */
const TEXTS: [string, boolean, (r: CompareRow) => string][] = [
  ["그레인프리", true, (r) => (r.grainFree ? "○" : "-")],
  ["주원료", false, (r) => (r.top.length ? r.top.join(", ") : "-")],
  ["원산지", false, (r) => r.origin ?? "-"],
  ["용량", false, (r) => r.sizes ?? "-"],
];

function CompareTable({ items, showAll }: { items: Item[]; showAll: boolean }) {
  const rows = items.map((x) => x.row);
  const label = "sticky left-0 z-[1] bg-surface px-2 py-2 text-left text-[11px] font-medium text-muted";
  return (
    <div className="-mx-1 overflow-x-auto">
      <table className="w-full table-fixed border-separate border-spacing-0 text-xs tabular">
        <colgroup>
          <col className="w-[64px]" />
          {items.map((x) => (
            <col key={x.id} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th className={label} />
            {items.map(({ id, row }) => (
              <th key={id} className="px-1 pb-2 align-top font-normal">
                <div className="relative mx-auto max-w-[120px]">
                  <button
                    onClick={() => setCompare(items.map((x) => x.id).filter((x) => x !== id))}
                    aria-label="비교에서 빼기"
                    className="absolute -right-1 -top-1 z-[1] flex h-6 w-6 items-center justify-center rounded-full bg-surface text-[11px] text-muted shadow ring-1 ring-line"
                  >
                    ✕
                  </button>
                  <Link href={`/p/${id}/`} className="block">
                    <div className="mx-auto h-14 w-14 overflow-hidden rounded-lg bg-white ring-1 ring-line">
                      {row?.image && (
                        // eslint-disable-next-line @next/next/no-img-element -- 정적 사이트라 원본 썸네일을 그대로 쓴다
                        <img src={sizedImage(row.image, "xs")} alt="" referrerPolicy="no-referrer" className="h-full w-full object-contain" />
                      )}
                    </div>
                    <p className="mt-1 truncate text-[11px] font-extrabold">{row?.brand ?? "…"}</p>
                    <p className="line-clamp-2 text-[10px] leading-tight text-muted" title={row?.name}>
                      {row?.name ?? "불러오는 중"}
                    </p>
                  </Link>
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {METRICS.filter((m) => showAll || m.main).map((m) => {
            const vals = rows.map((r) => (r ? m.get(r) : undefined));
            const nums = vals.filter((v): v is number => typeof v === "number");
            if (!nums.length) return null;
            const max = Math.max(...nums);
            const best = m.better && nums.length > 1 ? (m.better === "high" ? max : Math.min(...nums)) : null;
            return (
              <tr key={m.key}>
                <td className={`${label} border-t border-line`}>{m.label}</td>
                {vals.map((v, i) => {
                  const win = best !== null && v === best;
                  return (
                    <td key={items[i].id} className="border-t border-line px-1.5 py-2 text-center">
                      <span className={`text-[13px] ${win ? "font-black text-brand" : "font-bold"}`}>{typeof v === "number" ? m.fmt(v) : "-"}</span>
                      {typeof v === "number" && max > 0 && (
                        <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-surface-2">
                          <span className={`block h-full rounded-full ${win ? "bg-brand" : "bg-muted/40"}`} style={{ width: `${(v / max) * 100}%` }} />
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            );
          })}
          {TEXTS.filter(([, main]) => showAll || main).map(([name, , fn]) =>
            rows.some((r) => r && fn(r) !== "-") ? (
              <tr key={name}>
                <td className={`${label} border-t border-line`}>{name}</td>
                {rows.map((r, i) => (
                  <td key={items[i].id} className="border-t border-line px-1.5 py-2 text-center text-[11px] leading-snug">
                    {r ? fn(r) : "-"}
                  </td>
                ))}
              </tr>
            ) : null,
          )}
        </tbody>
      </table>
    </div>
  );
}

/**
 * 맞춤형 비교 보드.
 * - panel: PC 오른쪽에 항상 떠 있는 비교 칸
 * - sheet: 휴대폰에서 아래 비교함 바를 누르면 올라오는 전체 화면
 * - page: /compare/ 페이지
 */
export function CompareBoard({ variant }: { variant: "panel" | "sheet" | "page" }) {
  const ids = useCompare();
  const { index, items } = useCompareItems(ids);
  const [showAll, setShowAll] = useState(variant === "page");

  if (!ids.length) {
    return (
      <div className={`rounded-2xl bg-surface-2 p-5 text-sm text-muted ${variant === "page" ? "text-center" : ""}`}>
        <p className="font-bold text-ink">⇄ 맞춤형 성분 비교</p>
        <p className="mt-1 leading-relaxed">
          상품의 <b className="text-ink">⇄ 비교담기</b>를 누르면 여기에 최대 {COMPARE_MAX}개까지 나란히 비교돼요. 성분은 모두 수분을 뺀 기준이에요.
        </p>
        {variant === "page" && (
          <Link href="/c/dog-food/" className="mt-4 inline-block rounded-full bg-brand px-4 py-2 font-bold text-white">
            사료 둘러보기
          </Link>
        )}
      </div>
    );
  }

  return (
    <section>
      <div className="mb-3 flex items-center justify-between gap-2">
        {variant === "sheet" ? (
          <p className="text-xs text-muted">
            <b className="text-ink tabular">{ids.length}/{COMPARE_MAX}</b> 담음 · 수분 제외 기준
          </p>
        ) : (
          <h2 className="text-[17px] font-extrabold">
            <span className="text-accent">⇄</span> 성분 비교 <span className="text-sm font-bold text-muted tabular">{ids.length}/{COMPARE_MAX}</span>
          </h2>
        )}
        <button onClick={() => setCompare([])} className="rounded-full border border-line px-2.5 py-1 text-xs font-semibold">
          전체 비우기
        </button>
      </div>
      {index ? <CompareTable items={items} showAll={showAll} /> : <p className="py-6 text-center text-sm text-muted">불러오는 중…</p>}
      <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-muted">
        <span>{items.length < 2 ? "하나 더 담으면 나란히 비교돼요." : "더 나은 값을 주황색으로 표시해요."}</span>
        <button onClick={() => setShowAll(!showAll)} className="shrink-0 font-bold text-accent">
          {showAll ? "간단히 보기" : "모든 항목 보기"}
        </button>
      </div>
    </section>
  );
}
