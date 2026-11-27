"use client";

import { useEffect, useState } from "react";

/**
 * [쿠팡에서 열기]를 누른 상품 id (누른 순서).
 * 확장 프로그램(admin.js)이 document 단계에서 클릭을 가로채 뒤쪽 탭으로 열기 때문에, 그보다 먼저 오는 window 단계에서 듣는다.
 * 링크에는 data-open-id 를 붙인다.
 */
export function useOpened(): string[] {
  const [opened, setOpened] = useState<string[]>([]);
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0) return;
      const a = (e.target as Element | null)?.closest?.("a[data-open-id]") as HTMLAnchorElement | null;
      const id = a?.dataset.openId;
      if (id) setOpened((o) => (o.includes(id) ? o : [...o, id]));
    };
    window.addEventListener("click", onClick, true);
    return () => window.removeEventListener("click", onClick, true);
  }, []);
  return opened;
}

/** 아직 열지 않은 상품(앞에서 limit 개) 다음에, 연 상품을 누른 순서대로 목록 맨 뒤에 둔다 */
export function openedLast<T extends { id: string }>(items: T[], opened: string[], limit = Infinity): { rows: T[]; rest: number } {
  const pos = new Map(opened.map((id, i) => [id, i]));
  const fresh = items.filter((t) => !pos.has(t.id));
  const done = items.filter((t) => pos.has(t.id)).sort((a, b) => pos.get(a.id)! - pos.get(b.id)!);
  return { rows: [...fresh.slice(0, limit), ...done], rest: Math.max(fresh.length - limit, 0) };
}
