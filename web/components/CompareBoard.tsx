"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { sizedImage } from "@/lib/image";
import { COMPARE_MAX, setCompare, useCompare } from "./CompareButton";
import { DragRail } from "./DragRail";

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

/** 지표: [키, 이름, 더 좋은 쪽("high"|"low"|null)] — 수분 제외 기준 */
const METRICS: [string, string, "high" | "low" | null][] = [
  ["protein", "단백질", "high"],
  ["fat", "지방", null],
  ["carbs", "탄수화물", "low"],
  ["fiber", "조섬유", null],
  ["ash", "조회분", null],
  ["calcium", "칼슘", null],
  ["phosphorus", "인", null],
];

const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;
const pct = (v: number | undefined) => (v === undefined ? "-" : `${+v.toFixed(1)}%`);

/**
 * 맞춤형 비교 보드. 목록에서 "비교담기"를 누르면 그 자리에서 바로 성분이 나란히 비교된다.
 * full 이 아니면 담은 상품이 없을 때 아무것도 그리지 않는다.
 */
export function CompareBoard({ full = false }: { full?: boolean }) {
  const ids = useCompare();
  const [index, setIndex] = useState<Record<string, CompareRow> | null>(null);

  useEffect(() => {
    if (ids.length || full) loadCompareIndex().then(setIndex);
  }, [ids.length, full]);

  if (!ids.length) {
    return full ? (
      <div className="rounded-2xl bg-surface-2 p-6 text-center text-sm text-muted">
        비교함이 비어 있어요. 목록이나 상품 페이지에서 <b className="text-ink">⇄ 비교담기</b>를 눌러 최대 {COMPARE_MAX}개까지 담아 보세요.
        <div className="mt-4">
          <Link href="/c/dog-food/" className="rounded-full bg-brand px-4 py-2 font-bold text-white">
            사료 둘러보기
          </Link>
        </div>
      </div>
    ) : null;
  }

  const items = ids.map((id) => ({ id, row: index?.[id] })).filter((x) => !index || x.row);
  const best = (key: string, mode: "high" | "low" | null) => {
    if (!mode) return null;
    const vals = items.map((x) => x.row?.dm[key]).filter((v): v is number => v !== undefined);
    if (vals.length < 2) return null;
    return mode === "high" ? Math.max(...vals) : Math.min(...vals);
  };

  return (
    <section className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-1.5 text-[17px] font-extrabold">
            <span className="text-accent">⇄</span> 맞춤형 성분 비교
          </h2>
          <p className="text-xs text-muted">수분을 뺀 기준으로 성분을 한눈에 비교해요</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="text-xs text-muted tabular">
            {ids.length} / {COMPARE_MAX} 선택됨
          </span>
          <button onClick={() => setCompare([])} className="rounded-full border border-line px-2.5 py-1 text-xs font-semibold">
            전체 초기화
          </button>
        </div>
      </div>

      <DragRail className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
        {items.map(({ id, row }) => (
          <div key={id} className="relative w-[46%] shrink-0 rounded-xl border border-line p-2.5">
            <button
              onClick={() => setCompare(ids.filter((x) => x !== id))}
              aria-label="비교에서 빼기"
              className="absolute right-1.5 top-1.5 h-6 w-6 rounded-full text-muted hover:bg-surface-2"
            >
              ✕
            </button>
            <div className="flex gap-2">
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-white ring-1 ring-line">
                {row?.image && (
                  // eslint-disable-next-line @next/next/no-img-element -- 정적 사이트라 원본 썸네일을 그대로 쓴다
                  <img src={sizedImage(row.image, "xs")} alt="" referrerPolicy="no-referrer" className="h-full w-full object-contain" />
                )}
              </div>
              <div className="min-w-0 pr-4">
                <p className="truncate text-[11px] font-bold text-muted">{row?.brand}</p>
                <p className="line-clamp-2 text-xs font-semibold leading-snug">{row?.name ?? "불러오는 중…"}</p>
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between">
              <span className="text-sm font-extrabold text-brand tabular">단백질 {pct(row?.dm.protein)}</span>
              <Link href={`/p/${id}/`} className="text-[11px] font-semibold text-accent">
                상세 ↗
              </Link>
            </div>
          </div>
        ))}
      </DragRail>

      {index && (
        <div className="mt-3 overflow-x-auto rounded-xl bg-surface-2">
          <table className="w-full text-xs tabular">
            <thead>
              <tr className="text-muted">
                <th className="px-3 py-2 text-left font-medium">지표</th>
                {items.map(({ id, row }) => (
                  <th key={id} className="min-w-24 px-2 py-2 text-center align-top font-semibold text-ink">
                    {/* 같은 브랜드끼리 비교할 때도 구분되도록 상품명을 보여 준다 */}
                    <span className="line-clamp-2 leading-snug">{row?.name ?? ""}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {METRICS.map(([key, label, mode]) => {
                if (!items.some((x) => x.row?.dm[key] !== undefined)) return null;
                const b = best(key, mode);
                return (
                  <tr key={key}>
                    <td className="px-3 py-2 text-muted">{label}</td>
                    {items.map(({ id, row }) => {
                      const v = row?.dm[key];
                      return (
                        <td key={id} className={`px-2 py-2 text-center ${b !== null && v === b ? "font-extrabold text-brand" : "font-semibold"}`}>
                          {pct(v)}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
              {(
                [
                  ["쿠팡 가격", (r: CompareRow) => (r.price ? won(r.price) : "-")],
                  ["100g당", (r: CompareRow) => (r.per100g ? won(r.per100g) : "-")],
                  ["칼로리", (r: CompareRow) => (r.kcal ? `${r.kcal.toLocaleString()}kcal/kg` : "-")],
                  ["그레인프리", (r: CompareRow) => (r.grainFree ? "○" : "-")],
                  ["주원료", (r: CompareRow) => (r.top.length ? r.top.join(", ") : "-")],
                  ["용량", (r: CompareRow) => r.sizes ?? "-"],
                  ["원산지", (r: CompareRow) => r.origin ?? "-"],
                ] as [string, (r: CompareRow) => string][]
              ).map(([label, fn]) =>
                items.some((x) => x.row && fn(x.row) !== "-") ? (
                  <tr key={label}>
                    <td className="px-3 py-2 text-muted whitespace-nowrap">{label}</td>
                    {items.map(({ id, row }) => (
                      <td key={id} className="px-2 py-2 text-center leading-snug">
                        {row ? fn(row) : "-"}
                      </td>
                    ))}
                  </tr>
                ) : null,
              )}
            </tbody>
          </table>
          <p className="px-3 pb-2 text-[11px] text-muted">
            {items.length < 2 ? "하나 더 담으면 나란히 비교할 수 있어요. " : ""}단백질은 높은 쪽, 탄수화물은 낮은 쪽을 주황색으로 표시해요.
          </p>
        </div>
      )}
    </section>
  );
}
