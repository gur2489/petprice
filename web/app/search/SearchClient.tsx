"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CompareToggle } from "@/components/CompareButton";
import { matchTerm } from "@/lib/hangul";
import { ProductImg } from "@/components/ProductImg";

type Row = [
  id: string,
  title: string,
  brand: string,
  category: string,
  protein: number | null,
  fat: number | null,
  hasIng: number,
  image: string,
  price: number | null,
];

type Link2 = { label: string; href: string };
type BrandLink = { name: string; href: string; count: number };

export function SearchClient({ suggestions, brands, shortcuts }: { suggestions: string[]; brands: BrandLink[]; shortcuts: Link2[] }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [q, setQ] = useState("");

  useEffect(() => {
    // 홈 검색 상자나 키워드 칩에서 넘어온 검색어 (?q=)
    // 정적 HTML에는 검색어가 없으므로 마운트 후 주소에서 한 번 읽는다
    const initial = new URLSearchParams(window.location.search).get("q");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 주소의 검색어를 처음 한 번만 반영
    if (initial) setQ(initial);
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
        const hay = `${r[1]} ${r[2]} ${r[3]}`;
        return terms.every((t) => matchTerm(hay, t));
      })
      .sort((a, b) => b[6] - a[6])
      .slice(0, 100);
  }, [rows, q]);

  // 자동완성: 브랜드 페이지와 조건별 순위 바로가기 (띄어쓰기 무시, 초성 검색)
  const query = q.trim();
  const brandHits = query ? brands.filter((b) => matchTerm(b.name, query)).slice(0, 4) : [];
  const shortcutHits = query ? shortcuts.filter((s) => query.split(/\s+/).every((t) => matchTerm(s.label, t))).slice(0, 4) : [];

  return (
    <div className="space-y-4">
      <div className="relative">
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="브랜드·상품명·초성 (예: 로얄캐닌, ㄹㅇㅋㄴ, 연어)"
          className="w-full rounded-full bg-surface-2 py-3 pl-5 pr-12 outline-none focus:ring-2 focus:ring-brand"
        />
        {q && (
          <button onClick={() => setQ("")} aria-label="지우기" className="absolute right-3 top-1/2 -translate-y-1/2 h-7 w-7 rounded-full bg-muted/30 text-sm">
            ✕
          </button>
        )}
      </div>

      {(brandHits.length > 0 || shortcutHits.length > 0) && (
        <ul className="overflow-hidden rounded-2xl ring-1 ring-line" aria-label="바로가기">
          {brandHits.map((b) => (
            <li key={b.href}>
              <Link href={b.href} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-sm font-black text-brand">{b.name.slice(0, 1)}</span>
                <span className="min-w-0 flex-1 text-[15px]">
                  <b>{b.name}</b> <span className="text-[13px] text-muted">브랜드 · {b.count}개</span>
                </span>
                <span className="text-muted" aria-hidden>›</span>
              </Link>
            </li>
          ))}
          {shortcutHits.map((s) => (
            <li key={s.href} className="border-t border-line first:border-0">
              <Link href={s.href} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-mint-soft text-mint" aria-hidden>
                  ★
                </span>
                <span className="min-w-0 flex-1 text-[15px] font-bold">{s.label}</span>
                <span className="text-muted" aria-hidden>›</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {!q.trim() && (
        <div>
          <p className="mb-2 text-sm font-bold">인기 브랜드</p>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <button key={s} onClick={() => setQ(s)} className="rounded-full border border-line px-3.5 py-1.5 text-sm">
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      {rows === null && q.trim() && <p className="text-sm text-muted">상품 목록을 불러오는 중…</p>}
      {rows && q.trim() && results.length > 0 && (
        <p className="text-sm text-muted">
          {results.length}개 결과{results.length === 100 ? " (상위 100개)" : ""}
        </p>
      )}
      {rows && q.trim() && results.length === 0 && (
        <div className="rounded-2xl bg-surface-2 p-5 text-center">
          <p className="font-bold">&lsquo;{q.trim()}&rsquo;에 맞는 상품을 찾지 못했어요</p>
          <p className="mt-1 text-sm text-muted">브랜드 이름이나 짧은 단어로 다시 검색해 보세요.</p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {suggestions.slice(0, 6).map((s) => (
              <button key={s} onClick={() => setQ(s)} className="rounded-full bg-surface px-3.5 py-1.5 text-sm ring-1 ring-line">
                {s}
              </button>
            ))}
          </div>
          <Link href="/c/dog-food/" className="mt-4 inline-block rounded-full bg-brand px-4 py-2 text-sm font-bold text-white">
            강아지 사료 전체 보기
          </Link>
        </div>
      )}
      <ul className="divide-y divide-line">
        {results.map((r) => (
          <li key={r[0]} className="relative">
            <Link href={`/p/${r[0]}/`} className={`flex items-center gap-3 py-3 ${r[6] ? "pr-20" : ""}`}>
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-white ring-1 ring-line dark:ring-0">
                <ProductImg src={r[7]} size="sm" className="h-full w-full" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs text-muted">
                  {r[2] || "브랜드 미상"} · {r[3]}
                </div>
                <div className="text-sm line-clamp-2">{r[1]}</div>
                <div className="text-xs font-semibold tabular text-brand">
                  {r[4] !== null ? `단백질 ${Math.round(r[4])}%` : "성분표 준비 중"}
                  {r[5] !== null ? ` · 지방 ${Math.round(r[5])}%` : ""}
                </div>
                {r[8] && <div className="text-sm font-black tabular">{r[8].toLocaleString("ko-KR")}원</div>}
              </div>
            </Link>
            {r[6] === 1 && <CompareToggle id={r[0]} size="icon" className="absolute right-0 top-1/2 -translate-y-1/2" />}
          </li>
        ))}
      </ul>
    </div>
  );
}
