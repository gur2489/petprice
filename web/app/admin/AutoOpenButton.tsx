"use client";

import { useEffect, useRef, useState } from "react";
import { NEED, older } from "./ExtStatus";

/** minMs ~ maxMs 사이의 랜덤 밀리초 (1500 ~ 2500 → 1.50초 ~ 2.50초) */
const getRandomDelayMs = (minMs = 1500, maxMs = 2500) => Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;

type Props<T extends { id: string }> = {
  /** 화면에 보이는 목록 (열지 않은 것 먼저, 연 것은 뒤) */
  rows: T[];
  /** 확인할 전체 목록 (보이는 목록을 다 열면 여기서 이어서 연다) */
  left: T[];
  /** [쿠팡에서 열기]를 누른 상품 id (useOpened) */
  opened: string[];
  /** 보이는 목록을 다 열었을 때 더 보여 줄 개수를 늘린다 (목록을 잘라서 보여 주는 화면만) */
  onNeedMore?: (atLeast: number) => void;
};

/**
 * [보이는 목록 자동 열기]: 1.5~2.5초마다 아직 열지 않은 [쿠팡에서 열기] 링크(data-open-id)를 위에서부터 하나씩 누른다.
 * 누른 링크는 확장 프로그램(admin.js)이 가로채 줄에 넣고, 실제로는 8~15초 간격·동시에 2개·하루 150개로 천천히 연다.
 * 확장 프로그램이 꺼져 있거나 이전 버전이면 클릭마다 진짜 새 탭이 열려 쿠팡이 IP를 막을 수 있어 시작하지 않는다 (2026-11-27 겪음).
 * 가격 확인·용량 확인 화면이 함께 쓴다.
 */
export function AutoOpenButton<T extends { id: string }>({ rows, left, opened, onNeedMore }: Props<T>) {
  const [autoOpen, setAutoOpen] = useState(false);
  const [lastWaitSec, setLastWaitSec] = useState<string | null>(null);
  const clickedIdsRef = useRef<Set<string>>(new Set());
  const leftRef = useRef(left);
  const rowsRef = useRef(rows);
  const openedRef = useRef(opened);
  const needMoreRef = useRef(onNeedMore);

  useEffect(() => {
    leftRef.current = left;
    rowsRef.current = rows;
    openedRef.current = opened;
    needMoreRef.current = onNeedMore;
  }, [left, rows, opened, onNeedMore]);

  useEffect(() => {
    if (!autoOpen) return;
    let cancelled = false;
    let timeoutId: number | undefined;

    const scheduleNextClick = () => {
      if (cancelled) return;
      const delayMs = getRandomDelayMs(1500, 2500);
      timeoutId = window.setTimeout(() => {
        if (cancelled) return;
        setLastWaitSec((delayMs / 1000).toFixed(2));
        const openedSet = new Set(openedRef.current);
        const isUnopened = (id: string) => !clickedIdsRef.current.has(id) && !openedSet.has(id);

        let target = rowsRef.current.find((r) => isUnopened(r.id));
        if (!target) {
          target = leftRef.current.find((t) => isUnopened(t.id));
          if (target) needMoreRef.current?.(openedRef.current.length + 30);
        }
        if (!target) {
          setAutoOpen(false);
          setLastWaitSec(null);
          return;
        }
        const linkEl = document.querySelector<HTMLAnchorElement>(`a[data-open-id="${target.id}"]`);
        if (linkEl) {
          clickedIdsRef.current.add(target.id);
          linkEl.click(); // 확장 프로그램이 가로채 줄에 넣는다
        }
        scheduleNextClick();
      }, delayMs);
    };

    scheduleNextClick();
    return () => {
      cancelled = true;
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, [autoOpen]);

  const toggle = () => {
    const ver = document.documentElement.getAttribute("data-mnbap-ext");
    if (!autoOpen && (!ver || older(ver, NEED))) {
      alert(`멍냥밥 확장 프로그램 ${NEED} 이상이 이 화면에서 켜져 있어야 자동 열기를 쓸 수 있어요. 확장 프로그램을 새로고침(↻)한 뒤 이 화면도 새로고침해 주세요.`);
      return;
    }
    setAutoOpen((prev) => {
      if (prev) setLastWaitSec(null);
      return !prev;
    });
  };

  return (
    <div className="flex items-center gap-2">
      {autoOpen && lastWaitSec && (
        <span className="text-xs font-bold text-muted" title="줄에 넣는 간격이에요. 실제로 쿠팡 탭이 열리는 간격은 확장 프로그램이 8~15초로 정해요">
          줄 넣기 {lastWaitSec}초
        </span>
      )}
      <button
        type="button"
        onClick={toggle}
        className={`rounded-xl px-3.5 py-2 text-xs font-extrabold text-white ${autoOpen ? "bg-neutral-800" : "bg-[#e52528]"}`}
      >
        {autoOpen ? "자동 열기 중지" : "보이는 목록 자동 열기"}
      </button>
    </div>
  );
}
