"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { track } from "@/lib/analytics";
import type { AllergenKey } from "@/lib/allergens";
import type { Stage } from "@/lib/lifestage";
import { COMPARE_MAX, setCompare, useCompare } from "./CompareButton";
import { NumBadge } from "./NumBadge";
import { EmptyState } from "./ui";
import { KibbleBowl } from "./CuteIcons";
import { ProductImg } from "@/components/ProductImg";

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
  /** kcal 이 표기값이 아니라 보증성분으로 계산한 값인지 */
  kcalCalc: boolean;
  /** 1,000kcal당 g (열량을 알 때) */
  per1k: Record<string, number>;
  sizes: string | null;
  origin: string | null;
  /** 쿠팡 가격 (기록이 없으면 null) */
  price: number | null;
  per100g: number | null;
  cat: string;
  allergens: AllergenKey[] | null;
  stages: Stage[];
  extras: string;
};

/** 비교하는 상품마다 붙는 색 (담은 순서대로, globals.css 에서 색약 구분 검증) */
export const SERIES = ["var(--s1)", "var(--s2)", "var(--s3)"];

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

type Metric = {
  key: string;
  label: string;
  /** 어느 쪽이 나은지 (없으면 표시하지 않음) */
  better: "high" | "low" | null;
  hint: string;
  main: boolean;
  get: (r: CompareRow) => number | null | undefined;
  fmt: (v: number) => string;
};
const pct = (v: number) => `${+v.toFixed(1)}%`;
const won = (v: number) => `${v.toLocaleString("ko-KR")}원`;
const METRICS: Metric[] = [
  { key: "protein", label: "단백질", better: null, hint: "나이·활동량에 따라 필요한 양이 달라요", main: true, get: (r) => r.dm.protein, fmt: pct },
  { key: "fat", label: "지방", better: null, hint: "체중 관리 중이면 눈여겨보세요", main: true, get: (r) => r.dm.fat, fmt: pct },
  { key: "carbs", label: "탄수화물", better: null, hint: "추정치", main: true, get: (r) => r.dm.carbs, fmt: pct },
  { key: "per100g", label: "단위 가격", better: "low", hint: "사료 100g당 · 영양제 1g당", main: true, get: (r) => (r.per100g == null ? null : r.cat?.endsWith("supplement") ? Math.round(r.per100g) / 100 : r.per100g), fmt: (v) => `${(v < 10 ? Math.round(v * 10) / 10 : Math.round(v)).toLocaleString("ko-KR")}원` },
  { key: "price", label: "쿠팡 가격", better: "low", hint: "기록한 판매가", main: true, get: (r) => r.price, fmt: won },
  { key: "p1k", label: "단백질 (1,000kcal당)", better: null, hint: "같은 열량을 먹였을 때 든 양", main: false, get: (r) => r.per1k?.protein, fmt: (v) => `${Math.round(v)}g` },
  { key: "f1k", label: "지방 (1,000kcal당)", better: null, hint: "같은 열량을 먹였을 때 든 양", main: false, get: (r) => r.per1k?.fat, fmt: (v) => `${Math.round(v)}g` },
  { key: "fiber", label: "조섬유", better: null, hint: "", main: false, get: (r) => r.dm.fiber, fmt: pct },
  { key: "ash", label: "조회분", better: null, hint: "", main: false, get: (r) => r.dm.ash, fmt: pct },
  { key: "calcium", label: "칼슘", better: null, hint: "", main: false, get: (r) => r.dm.calcium, fmt: pct },
  { key: "phosphorus", label: "인", better: null, hint: "", main: false, get: (r) => r.dm.phosphorus, fmt: pct },
  { key: "kcal", label: "칼로리", better: null, hint: "kcal/kg (표기가 없으면 보증성분으로 계산)", main: false, get: (r) => r.kcal, fmt: (v) => v.toLocaleString() },
];
const TEXTS: [string, boolean, (r: CompareRow) => string][] = [
  ["그레인프리", true, (r) => (r.grainFree ? "예" : "아니오")],
  ["주원료", false, (r) => (r.top.length ? r.top.join(", ") : "-")],
  ["원산지", false, (r) => r.origin ?? "-"],
  ["용량", false, (r) => r.sizes ?? "-"],
];

/** 비교 링크 공유: 휴대폰은 공유 창, 아니면 주소 복사 */
function ShareButton({ ids }: { ids: string[] }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = `${location.origin}/compare/?ids=${ids.join(",")}`;
    track("share", { content_type: "compare", item_count: ids.length, method: typeof navigator.share === "function" ? "share_sheet" : "copy" });
    try {
      if (navigator.share) {
        await navigator.share({ title: "사료 성분 비교 - 멍냥밥", text: "이 사료들 성분 비교해 봤어요", url });
        return;
      }
      await navigator.clipboard.writeText(url);
    } catch {
      // 공유 창을 닫았거나 복사가 막힌 경우: 주소를 직접 보여 준다
      prompt("이 주소를 복사해 공유하세요", url);
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button onClick={share} className="flex items-center gap-1 rounded-full bg-brand px-3 py-1.5 text-xs font-bold text-white">
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" />
      </svg>
      {copied ? "링크 복사됨" : "링크 공유"}
    </button>
  );
}

/** 상품 번호 표시 (색만으로 구분하지 않도록 번호를 같이 쓴다) */
function Swatch({ i, size = 20 }: { i: number; size?: number }) {
  return <NumBadge n={i + 1} size={size} bg={SERIES[i]} fontSize={size >= 20 ? 11 : 10} label={`${i + 1}번 상품`} />;
}

function ProductHeads({ items }: { items: Item[] }) {
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map(({ id, row }, i) => (
        <div key={id} className="relative rounded-2xl border-t-4 bg-surface-2 p-2.5 pt-2" style={{ borderTopColor: SERIES[i] }}>
          <button
            onClick={() => setCompare(items.map((x) => x.id).filter((x) => x !== id))}
            aria-label="비교에서 빼기"
            className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full text-xs text-muted hover:bg-surface"
          >
            ✕
          </button>
          <Link href={`/p/${id}/`} className="block">
            <Swatch i={i} />
            <div className="mx-auto mt-1 aspect-square w-full max-w-[96px] overflow-hidden rounded-xl">
              <ProductImg src={row?.image} size="sm" className="h-full w-full mix-blend-multiply dark:mix-blend-normal" />
            </div>
            <p className="mt-2 truncate text-sm font-extrabold">{row?.brand ?? "…"}</p>
            <p className="line-clamp-2 text-xs leading-snug text-muted" title={row?.name}>
              {row?.name ?? "불러오는 중"}
            </p>
          </Link>
        </div>
      ))}
    </div>
  );
}

function MetricBlock({ m, items }: { m: Metric; items: Item[] }) {
  const vals = items.map((x) => (x.row ? m.get(x.row) : undefined));
  const nums = vals.filter((v): v is number => typeof v === "number");
  if (!nums.length) return null;
  const max = Math.max(...nums);
  const best = m.better && nums.length > 1 && new Set(nums).size > 1 ? (m.better === "high" ? max : Math.min(...nums)) : null;
  return (
    <div className="py-3.5">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <span className="text-[15px] font-extrabold">{m.label}</span>
        {m.hint && <span className="text-xs text-muted">{m.hint}</span>}
      </div>
      <ul className="space-y-2">
        {vals.map((v, i) => (
          <li key={items[i].id} className="flex items-center gap-2.5">
            <Swatch i={i} />
            <span className="h-3 flex-1 overflow-hidden rounded-full bg-surface-2">
              {typeof v === "number" && max > 0 && (
                <span className="block h-full rounded-full" style={{ width: `${Math.max((v / max) * 100, 2)}%`, background: SERIES[i] }} />
              )}
            </span>
            <span className="w-[76px] text-right text-[15px] font-bold tabular">{typeof v === "number" ? m.fmt(v) : "-"}</span>
            <span className="w-11 shrink-0 text-center">
              {best !== null && v === best && (
                <span className="rounded-md bg-brand-soft px-1.5 py-0.5 text-[10px] font-black text-brand">{m.better === "high" ? "최고" : "최저가"}</span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TextBlock({ items, rows }: { items: Item[]; rows: typeof TEXTS }) {
  const shown = rows.filter(([, , fn]) => items.some((x) => x.row && fn(x.row) !== "-"));
  if (!shown.length) return null;
  return (
    <div className="py-3.5">
      <div className="overflow-hidden rounded-2xl bg-surface-2">
        {shown.map(([name, , fn]) => (
          <div key={name} className="border-b border-line px-3 py-2.5 last:border-0">
            <p className="text-xs font-bold text-muted">{name}</p>
            <div className="mt-1 grid gap-2" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
              {items.map(({ id, row }, i) => (
                <p key={id} className="flex items-start gap-1.5 text-sm leading-snug">
                  <Swatch i={i} size={16} />
                  <span className="min-w-0">{row ? fn(row) : "-"}</span>
                </p>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * 맞춤형 비교 보드: 상품마다 색과 번호를 붙이고, 지표별로 막대를 나란히 놓는다.
 * - sheet: 비교함 바를 누르면 열리는 창
 * - page: /compare/ 페이지
 */
export function CompareBoard({ variant }: { variant: "sheet" | "page" }) {
  const ids = useCompare();
  const { index, items } = useCompareItems(ids);
  const [showAll, setShowAll] = useState(true);

  if (!ids.length) {
    return (
      <EmptyState
        art={<KibbleBowl className="h-14 w-14" />}
        title="비교함이 비어 있어요"
        actions={variant === "page" ? [{ href: "/c/dog-food/", label: "사료 둘러보기" }, { href: "/best/", label: "조건별 순위", primary: false }] : undefined}
      >
        사료의 <b className="text-ink">⇄ 비교</b>를 누르면 최대 {COMPARE_MAX}개까지 나란히 비교할 수 있어요.
      </EmptyState>
    );
  }
  if (!index) return <p className="py-10 text-center text-sm text-muted">불러오는 중…</p>;

  const metrics = METRICS.filter((m) => showAll || m.main);
  const texts = TEXTS.filter(([, main]) => showAll || main);
  return (
    <section>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-sm text-muted">
          <b className="text-ink tabular">{ids.length}</b>/{COMPARE_MAX}개 비교 중
        </p>
        <div className="flex gap-1.5">
          <ShareButton ids={ids} />
          <button onClick={() => setCompare([])} className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold">
            전체 비우기
          </button>
        </div>
      </div>
      <ProductHeads items={items} />
      {items.length < 2 && (
        <p className="mt-3 rounded-xl bg-brand-soft px-3 py-2 text-center text-sm font-semibold text-brand">상품을 하나 더 담으면 나란히 비교돼요</p>
      )}
      <div className="mt-2 divide-y divide-line">
        {metrics.map((m) => (
          <MetricBlock key={m.key} m={m} items={items} />
        ))}
        <TextBlock items={items} rows={texts} />
      </div>
      <p className="mb-3 rounded-2xl bg-surface-2 px-3.5 py-3 text-[13px] leading-relaxed text-muted">
        성분은 많고 적음이 곧 좋고 나쁨은 아니에요. 아이의 나이·체형·건강에 맞는지가 중요해요.{" "}
        <Link href="/my-pet/" className="font-bold text-brand">
          마이펫 맞춤 추천 ›
        </Link>
      </p>
      <button onClick={() => setShowAll(!showAll)} className="mt-1 w-full rounded-xl border border-line py-2.5 text-sm font-bold">
        {showAll ? "핵심 항목만 보기 ▲" : "조섬유·칼슘·원료 등 모든 항목 보기 ▼"}
      </button>
    </section>
  );
}
