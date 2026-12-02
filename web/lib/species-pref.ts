"use client";

// 홈 화면 강아지/고양이 메뉴와 PC 왼쪽 패널의 빠른 조건(고단백·저지방…)이 같이 쓰는 "지금 보고 있는 동물" (2026-12-02)
// - 고양이를 고르고 상품을 봤다가 뒤로 오면 다시 강아지로 돌아가던 문제: 고른 값을 이 기기에 기억해 둔다
// - 서버에서 만든 화면은 강아지로 그려지고, 브라우저에서 저장값을 읽어 바로 바꾼다 (useSyncExternalStore)
import { useSyncExternalStore } from "react";

export type Species = "dog" | "cat";
const KEY = "petprice.species";
const EVENT = "petprice:species";

let mem: Species | null = null; // 저장이 막힌 브라우저에서도 이번 방문 동안은 바뀌게

function read(): Species {
  if (mem) return mem;
  try {
    return localStorage.getItem(KEY) === "cat" ? "cat" : "dog";
  } catch {
    return "dog";
  }
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function useSpecies(): [Species, (s: Species) => void] {
  const s = useSyncExternalStore(subscribe, read, () => "dog" as Species);
  const set = (v: Species) => {
    mem = v;
    try {
      localStorage.setItem(KEY, v);
    } catch {
      /* 저장이 막혀 있으면 이번 화면에서만 */
    }
    window.dispatchEvent(new Event(EVENT));
  };
  return [s, set];
}
