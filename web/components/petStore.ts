"use client";

import { useSyncExternalStore } from "react";
import type { Pet } from "@/lib/recommend";

// 마이펫: 브라우저(localStorage)에만 저장한다. 서버로 보내지 않는다.
const KEY = "petprice.pets";
type State = { pets: Pet[]; active: string | null };
const EMPTY: State = { pets: [], active: null };

let raw: string | null = null;
let snapshot: State = EMPTY;
const listeners = new Set<() => void>();

function read(): State {
  let next: string | null = null;
  try {
    next = localStorage.getItem(KEY);
  } catch {
    // 저장이 막힌 브라우저
  }
  if (next === raw) return snapshot;
  raw = next;
  try {
    const v = JSON.parse(next ?? "null");
    snapshot = v && Array.isArray(v.pets) ? { pets: v.pets, active: v.active ?? v.pets[0]?.id ?? null } : EMPTY;
  } catch {
    snapshot = EMPTY;
  }
  return snapshot;
}

function write(s: State) {
  raw = JSON.stringify(s);
  snapshot = s;
  try {
    localStorage.setItem(KEY, raw);
  } catch {
    // 이번 화면에서만 유지
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => e.key === KEY && l();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

export function usePets(): State {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

/** 지금 고른 아이 (없으면 null) */
export function useActivePet(): Pet | null {
  const s = usePets();
  return s.pets.find((p) => p.id === s.active) ?? s.pets[0] ?? null;
}

export function savePet(p: Pet) {
  const s = read();
  const pets = s.pets.some((x) => x.id === p.id) ? s.pets.map((x) => (x.id === p.id ? p : x)) : [...s.pets, p];
  write({ pets, active: p.id });
}

export function removePet(id: string) {
  const s = read();
  const pets = s.pets.filter((x) => x.id !== id);
  write({ pets, active: pets[0]?.id ?? null });
}

export function selectPet(id: string) {
  write({ ...read(), active: id });
}
