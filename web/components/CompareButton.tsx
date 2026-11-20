"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

// 비교함: 브라우저(localStorage)에 상품 ID를 최대 4개까지 담아 둔다.
const KEY = "petprice.compare";
export const COMPARE_MAX = 4;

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
  try {
    localStorage.setItem(KEY, JSON.stringify(ids.slice(0, COMPARE_MAX)));
  } catch {
    // 저장이 막힌 브라우저(사생활 보호 모드 등)에서는 이번 화면에서만 유지된다
  }
  snapshot = ids.slice(0, COMPARE_MAX);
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

/** 상품 페이지의 "비교함에 담기" 버튼 */
export function CompareButton({ id }: { id: string }) {
  const ids = useCompare();
  const added = ids.includes(id);
  const full = !added && ids.length >= COMPARE_MAX;
  return (
    <button
      onClick={() => setCompare(added ? ids.filter((x) => x !== id) : [...ids, id])}
      disabled={full}
      className={`flex-1 rounded-xl border-2 py-3 text-center font-bold ${
        added ? "border-brand bg-brand-soft text-brand" : "border-line text-ink"
      } disabled:opacity-40`}
    >
      {added ? "✓ 비교함에 담김" : full ? `비교함이 가득 찼어요 (${COMPARE_MAX}개)` : "+ 비교함에 담기"}
    </button>
  );
}

/** 화면 아래에 떠 있는 비교함 바로가기 */
export function CompareBar() {
  const ids = useCompare();
  if (!ids.length) return null;
  return (
    <div className="pointer-events-none sticky bottom-[64px] z-30 flex justify-center px-4">
      <Link
        href="/compare/"
        className="pointer-events-auto flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-bold text-bg shadow-lg"
      >
        성분 비교하기
        <span className="rounded-full bg-brand px-2 py-0.5 text-xs text-white">{ids.length}</span>
      </Link>
    </div>
  );
}
