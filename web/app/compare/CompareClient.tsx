"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { setCompare, useCompare } from "@/components/CompareButton";

type Row = {
  name: string;
  brand: string | null;
  category: string;
  image: string | null;
  dm: Record<string, number>;
  fed: Record<string, number>;
  top: string[];
  count: number;
  grainFree: boolean;
  age: string | null;
  kcal: number | null;
  origin: string | null;
  other: string | null;
};

const NUTRIENTS: [string, string, "high" | "low" | null][] = [
  ["protein", "조단백질", "high"],
  ["fat", "조지방", null],
  ["carbs", "탄수화물", "low"],
  ["fiber", "조섬유", null],
  ["ash", "조회분", null],
  ["calcium", "칼슘", null],
  ["phosphorus", "인", null],
  ["omega3", "오메가3", null],
  ["omega6", "오메가6", null],
];

export function CompareClient() {
  const ids = useCompare();
  const [index, setIndex] = useState<Record<string, Row> | null>(null);

  useEffect(() => {
    fetch("/compare-index.json")
      .then((r) => r.json())
      .then(setIndex)
      .catch(() => setIndex({}));
  }, []);

  if (!ids.length)
    return (
      <div className="rounded-2xl bg-surface-2 p-6 text-center text-sm text-muted">
        비교함이 비어 있어요.
        <br />
        상품 페이지에서 <b className="text-ink">+ 비교함에 담기</b>를 눌러 최대 4개까지 담아 보세요.
        <div className="mt-4">
          <Link href="/c/dog-food/" className="rounded-full bg-brand px-4 py-2 font-bold text-white">
            사료 둘러보기
          </Link>
        </div>
      </div>
    );
  if (!index) return <p className="text-sm text-muted">성분 정보를 불러오는 중…</p>;

  const items = ids.map((id) => ({ id, row: index[id] }));
  const best = (key: string, mode: "high" | "low" | null) => {
    if (!mode) return null;
    const vals = items.map((x) => x.row?.dm[key]).filter((v): v is number => v !== undefined);
    if (vals.length < 2) return null;
    return mode === "high" ? Math.max(...vals) : Math.min(...vals);
  };

  return (
    <div className="space-y-3">
      <div className="-mx-4 overflow-x-auto">
        <table className="min-w-full border-separate border-spacing-0 text-sm tabular">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 w-20 bg-surface" />
              {items.map(({ id, row }) => (
                <th key={id} className="w-36 min-w-36 px-2 pb-3 align-top font-normal">
                  <div className="relative">
                    {row?.image ? (
                      // eslint-disable-next-line @next/next/no-img-element -- 정적 사이트라 원본 썸네일을 그대로 쓴다
                      <img src={row.image} alt="" referrerPolicy="no-referrer" className="aspect-square w-full rounded-xl bg-white object-contain ring-1 ring-line" />
                    ) : (
                      <div className="aspect-square w-full rounded-xl bg-surface-2" />
                    )}
                    <button
                      onClick={() => setCompare(ids.filter((x) => x !== id))}
                      aria-label="비교함에서 빼기"
                      className="absolute right-1 top-1 h-7 w-7 rounded-full bg-black/60 text-xs text-white"
                    >
                      ✕
                    </button>
                  </div>
                  <Link href={`/p/${id}/`} className="mt-2 block text-left">
                    <span className="block text-xs text-muted">{row?.brand}</span>
                    <span className="line-clamp-3 text-[13px] font-semibold leading-snug">{row?.name ?? "성분표 없는 상품"}</span>
                  </Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td colSpan={items.length + 1} className="bg-surface-2 px-4 py-1.5 text-xs font-bold text-muted">
                영양 성분 (수분 제외)
              </td>
            </tr>
            {NUTRIENTS.map(([key, label, mode]) => {
              if (!items.some((x) => x.row?.dm[key] !== undefined)) return null;
              const b = best(key, mode);
              return (
                <tr key={key}>
                  <td className="sticky left-0 bg-surface px-4 py-2.5 text-muted border-b border-line">{label}</td>
                  {items.map(({ id, row }) => {
                    const v = row?.dm[key];
                    return (
                      <td key={id} className={`px-2 py-2.5 text-center border-b border-line ${b !== null && v === b ? "font-extrabold text-brand" : "font-semibold"}`}>
                        {v === undefined ? "-" : `${+v.toFixed(1)}%`}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
            <tr>
              <td colSpan={items.length + 1} className="bg-surface-2 px-4 py-1.5 text-xs font-bold text-muted">
                원료
              </td>
            </tr>
            <tr>
              <td className="sticky left-0 bg-surface px-4 py-2.5 align-top text-muted border-b border-line">주원료</td>
              {items.map(({ id, row }) => (
                <td key={id} className="px-2 py-2.5 align-top text-xs leading-relaxed border-b border-line">
                  {row?.top.length
                    ? row.top.map((x, i) => (
                        <div key={x + i}>
                          <b className="text-brand">{i + 1}</b> {x}
                        </div>
                      ))
                    : <span className="text-muted">순서 정보 없음</span>}
                </td>
              ))}
            </tr>
            {(
              [
                ["그레인프리", (r: Row) => (r.grainFree ? "○ (추정)" : "-")],
                ["원료 수", (r: Row) => `${r.count}가지`],
                ["칼로리", (r: Row) => (r.kcal ? `${r.kcal.toLocaleString()} kcal/kg` : "-")],
                ["권장 연령", (r: Row) => r.age ?? "-"],
                ["원산지", (r: Row) => r.origin ?? "-"],
              ] as [string, (r: Row) => string][]
            ).map(([label, fn]) => (
              <tr key={label}>
                <td className="sticky left-0 bg-surface px-4 py-2.5 text-muted border-b border-line">{label}</td>
                {items.map(({ id, row }) => (
                  <td key={id} className="px-2 py-2.5 text-center text-xs border-b border-line">
                    {row ? fn(row) : "-"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted">
        단백질은 높은 쪽, 탄수화물은 낮은 쪽을 주황색으로 표시했어요. 좋고 나쁨은 반려동물의 나이·건강 상태에 따라 다르니 참고용으로 보세요.
      </p>
      <button onClick={() => setCompare([])} className="text-sm text-muted underline">
        비교함 비우기
      </button>
    </div>
  );
}
