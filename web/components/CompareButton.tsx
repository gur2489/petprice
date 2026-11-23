"use client";

import { useEffect, useSyncExternalStore } from "react";
import { createListStore } from "./listStore";

// 비교함: 상품 ID를 최대 3개까지 담는다
export const COMPARE_MAX = 3;
const compare = createListStore("petprice.compare", COMPARE_MAX);
// 찜: 관심 상품 (나중에 가격 알림의 바탕)
const saved = createListStore("petprice.saved", 200);
// 최근 본 상품
const recent = createListStore("petprice.recent", 30);

export const setCompare = compare.set;
export const setSaved = saved.set;
export const setRecent = recent.set;

export function useCompare(): string[] {
  return useSyncExternalStore(compare.subscribe, compare.get, compare.serverSnapshot);
}
export function useSaved(): string[] {
  return useSyncExternalStore(saved.subscribe, saved.get, saved.serverSnapshot);
}
export function useRecent(): string[] {
  return useSyncExternalStore(recent.subscribe, recent.get, recent.serverSnapshot);
}

/** 비교담기 버튼. 가득 차면 가장 먼저 담은 상품을 빼고 새로 담는다. */
export function CompareToggle({ id, size = "sm", className = "" }: { id: string; size?: "sm" | "lg"; className?: string }) {
  const ids = useCompare();
  const added = ids.includes(id);
  const toggle = (e: React.MouseEvent) => {
    e.preventDefault(); // 줄 전체가 링크여도 이동하지 않게
    e.stopPropagation();
    if (added) setCompare(ids.filter((x) => x !== id));
    else setCompare([...ids, id].slice(-COMPARE_MAX));
  };
  const base = size === "sm" ? "rounded-full px-3 py-1 text-xs font-bold" : "rounded-xl px-4 py-3.5 text-[15px] font-bold";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={added}
      className={`${base} ${added ? "bg-accent text-on-accent" : "border border-line bg-surface text-ink"} ${className}`}
    >
      {added ? "✓ 비교 중" : "⇄ 비교담기"}
    </button>
  );
}

/** 찜 버튼 (하트) */
export function SaveToggle({ id, className = "" }: { id: string; className?: string }) {
  const ids = useSaved();
  const on = ids.includes(id);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setSaved(on ? ids.filter((x) => x !== id) : [id, ...ids]);
      }}
      aria-pressed={on}
      aria-label={on ? "찜 해제" : "찜하기"}
      title={on ? "찜 해제" : "찜하기"}
      className={`flex h-9 w-9 items-center justify-center rounded-full hover:bg-surface-2 ${on ? "text-low" : "text-muted"} ${className}`}
    >
      <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2">
        <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

/** 상품 상세를 열면 최근 본 상품에 기록한다 (화면에는 아무것도 그리지 않음) */
export function RecordView({ id }: { id: string }) {
  useEffect(() => {
    const list = recent.get();
    if (list[0] !== id) setRecent([id, ...list.filter((x) => x !== id)]);
  }, [id]);
  return null;
}
