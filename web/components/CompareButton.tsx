"use client";

import { useSyncExternalStore } from "react";

// 비교함: 브라우저(localStorage)에 상품 ID를 최대 3개까지 담아 둔다.
const KEY = "petprice.compare";
export const COMPARE_MAX = 3;

function read(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, COMPARE_MAX) : [];
  } catch {
    return [];
  }
}

const listeners = new Set<() => void>();
let snapshot: string[] | null = null;

export function setCompare(ids: string[]) {
  const next = ids.slice(0, COMPARE_MAX);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // 저장이 막힌 브라우저(사생활 보호 모드 등)에서는 이번 화면에서만 유지된다
  }
  snapshot = next;
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      snapshot = read();
      l();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

const EMPTY: string[] = [];

export function useCompare(): string[] {
  return useSyncExternalStore(
    subscribe,
    () => (snapshot ??= read()),
    () => EMPTY,
  );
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
  const base =
    size === "sm"
      ? "rounded-full px-3 py-1 text-xs font-bold"
      : "rounded-xl px-4 py-3.5 text-[15px] font-bold";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={added}
      className={`${base} ${added ? "bg-accent text-white" : "border border-line bg-surface text-ink"} ${className}`}
    >
      {added ? "✓ 비교 중" : "⇄ 비교담기"}
    </button>
  );
}
