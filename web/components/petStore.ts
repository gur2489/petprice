"use client";

import { useSyncExternalStore } from "react";
import type { Pet } from "@/lib/recommend";
import { useMe } from "@/lib/community";

// 마이펫: 카카오 로그인한 사람만 쓸 수 있다 (2026-11-27 결정).
// 값은 브라우저(localStorage)에만 저장하고 서버로 보내지 않는다. 같은 브라우저를 여러 사람이 써도 섞이지 않게 계정마다 따로 둔다.
// 로그인 전에 이 브라우저에 저장해 둔 아이(예전 방식)는 처음 로그인할 때 그 계정으로 옮긴다.
const LEGACY_KEY = "petprice.pets";
type State = { pets: Pet[]; active: string | null };
const EMPTY: State = { pets: [], active: null };

let key: string | null = null; // 로그인한 계정의 저장 이름 (로그인 전에는 null → 아무것도 읽고 쓰지 않음)
let raw: string | null = null;
let snapshot: State = EMPTY;
const listeners = new Set<() => void>();

/** 로그인한 계정을 정한다 (useMe 결과로). 바뀌면 다시 읽는다 */
function setUser(id: number | null) {
  const next = id ? `petprice.pets.u${id}` : null;
  if (next === key) return;
  key = next;
  raw = null;
  snapshot = EMPTY;
  if (key) {
    try {
      // 예전 방식으로 저장된 아이가 있고 이 계정에는 아직 없으면 옮긴다
      const legacy = localStorage.getItem(LEGACY_KEY);
      if (legacy && !localStorage.getItem(key)) {
        localStorage.setItem(key, legacy);
        localStorage.removeItem(LEGACY_KEY);
      }
    } catch {
      // 저장이 막힌 브라우저
    }
  }
}

function read(): State {
  if (!key) return EMPTY;
  let next: string | null = null;
  try {
    next = localStorage.getItem(key);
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
  if (!key) return; // 로그인하지 않으면 저장하지 않는다
  raw = JSON.stringify(s);
  snapshot = s;
  try {
    localStorage.setItem(key, raw);
  } catch {
    // 이번 화면에서만 유지
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => e.key === key && l();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

/** 마이펫 목록. 로그인하지 않았으면 비어 있다 (마이펫을 쓰는 모든 화면이 이걸 거친다) */
export function usePets(): State {
  const { me } = useMe();
  setUser(me?.id ?? null);
  const s = useSyncExternalStore(subscribe, read, () => EMPTY);
  return me ? s : EMPTY;
}

/** 지금 고른 아이 (없거나 로그인하지 않았으면 null) */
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
