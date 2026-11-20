"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type Row = [id: string, title: string, brand: string, category: string, price: number, soldOut: 0 | 1, reviews: number];

export function SearchClient() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [q, setQ] = useState("");

  useEffect(() => {
    fetch("/search-index.json")
      .then((r) => r.json())
      .then(setRows)
      .catch(() => setRows([]));
  }, []);

  const results = useMemo(() => {
    const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!rows || !terms.length) return [];
    return rows
      .filter((r) => {
        const hay = `${r[1]} ${r[2]} ${r[3]}`.toLowerCase();
        return terms.every((t) => hay.includes(t));
      })
      .sort((a, b) => a[5] - b[5] || b[6] - a[6])
      .slice(0, 100);
  }, [rows, q]);

  return (
    <div className="space-y-4">
      <input
        autoFocus
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="브랜드나 상품명 (예: 로얄캐닌 미니, 관절, 연어)"
        className="w-full rounded-xl border border-line bg-surface px-4 py-3 outline-none focus:border-accent"
      />
      {rows === null && <p className="text-sm text-muted">상품 목록을 불러오는 중…</p>}
      {rows && q.trim() && <p className="text-sm text-muted">{results.length}개 결과{results.length === 100 ? " (상위 100개)" : ""}</p>}
      <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
        {results.map((r) => (
          <li key={r[0]}>
            <Link href={`/p/${r[0]}/`} className={`flex items-center gap-3 px-4 py-3 hover:bg-surface-2 ${r[5] ? "opacity-60" : ""}`}>
              <div className="min-w-0 flex-1">
                <div className="text-xs text-muted">
                  {r[3]} · {r[2] || "브랜드 미상"}
                </div>
                <div className="text-sm truncate">{r[1]}</div>
              </div>
              <div className="text-sm font-semibold tabular whitespace-nowrap">
                {r[4].toLocaleString("ko-KR")}원{r[5] ? " · 품절" : ""}
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
