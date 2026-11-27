"use client";

import { useEffect, useRef, useState } from "react";
import { ExtStatus, NEED, older } from "../ExtStatus";
import { openedLast, useOpened } from "../useOpened";

type Todo = { id: string; name: string; brand: string | null; seen: string; price: number; vendorItemId: string; url: string };
type Saved = { vendorItemId: string; readDate: string; price: number | null; soldOut: number };

/** 한국 날짜 (YYYY-MM-DD) */
const kstDate = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);

/** minMs ~ maxMs 사이의 랜덤 밀리초 반환 (1500 ~ 2500 -> 1.50초 ~ 2.50초) */
const getRandomDelayMs = (minMs = 1500, maxMs = 2500) =>
  Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;

export function PricesClient() {
  const [todo, setTodo] = useState<Todo[] | null>(null);
  const [saved, setSaved] = useState<Record<string, Saved>>({});
  const [show, setShow] = useState(30);
  const [autoOpen, setAutoOpen] = useState(false);
  const [lastWaitSec, setLastWaitSec] = useState<string | null>(null);
  const clickedIdsRef = useRef<Set<string>>(new Set());

  const refresh = () =>
    fetch("/api/manual-prices", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { items?: Saved[] }) => {
        const today = kstDate();
        setSaved(Object.fromEntries((d.items ?? []).filter((x) => x.readDate === today).map((x) => [x.vendorItemId, x])));
      })
      .catch(() => null);

  useEffect(() => {
    fetch("/price-todo.json")
      .then((r) => r.json())
      .then((d: { items: Todo[] }) => setTodo(d.items))
      .catch(() => setTodo([]));
    refresh();
    const onFocus = () => refresh();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  const today = kstDate();
  const left = todo?.filter((t) => t.seen !== today && !saved[t.vendorItemId]) ?? [];
  const doneToday = todo?.filter((t) => saved[t.vendorItemId]) ?? [];
  const opened = useOpened();
  const { rows, rest } = openedLast(left, opened, show);

  const leftRef = useRef(left);
  const rowsRef = useRef(rows);
  const openedRef = useRef(opened);

  useEffect(() => {
    leftRef.current = left;
    rowsRef.current = rows;
    openedRef.current = opened;
  }, [left, rows, opened]);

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

        const currentLeft = leftRef.current;
        const currentRows = rowsRef.current;
        const currentOpened = openedRef.current;
        const openedSet = new Set(currentOpened);

        const isUnopened = (id: string) => !clickedIdsRef.current.has(id) && !openedSet.has(id);

        let targetItem = currentRows.find((r) => isUnopened(r.id));

        if (!targetItem) {
          targetItem = currentLeft.find((t) => isUnopened(t.id));
          if (targetItem) {
            setShow((prev) => Math.max(prev, currentOpened.length + 30));
          }
        }

        if (!targetItem) {
          setAutoOpen(false);
          setLastWaitSec(null);
          return;
        }

        const linkEl = document.querySelector<HTMLAnchorElement>(`a[data-open-id="${targetItem.id}"]`);
        if (linkEl) {
          clickedIdsRef.current.add(targetItem.id);
          linkEl.click();
        } else {
          scheduleNextClick();
          return;
        }

        scheduleNextClick();
      }, delayMs);
    };

    scheduleNextClick();

    return () => {
      cancelled = true;
      if (timeoutId !== undefined) {
        window.clearTimeout(timeoutId);
      }
    };
  }, [autoOpen]);

  const handleToggleAutoOpen = () => {
    // 확장 프로그램이 꺼져 있거나 이전 버전이면 클릭마다 진짜 새 탭이 열려 쿠팡이 IP를 막을 수 있다 (2026-11-27 겪음).
    // 확장 프로그램이 있으면 클릭은 줄에 들어가고, 실제로는 8~15초 간격·동시에 2개·하루 150개로 천천히 열린다.
    const ver = document.documentElement.getAttribute("data-mnbap-ext");
    if (!autoOpen && (!ver || older(ver, NEED))) {
      alert(`멍냥밥 확장 프로그램 ${NEED} 이상이 이 화면에서 켜져 있어야 자동 열기를 쓸 수 있어요. 확장 프로그램을 새로고침(↻)한 뒤 이 화면도 새로고침해 주세요.`);
      return;
    }
    setAutoOpen((prev) => {
      const next = !prev;
      if (!next) {
        setLastWaitSec(null);
      }
      return next;
    });
  };

  return (
    <div className="px-5 py-6">
      <h1 className="text-[24px] font-black tracking-tight">가격 확인</h1>
      <p className="mt-1 text-sm leading-relaxed text-muted">
        쿠팡 검색 API 한도 때문에 자동 수집이 다 못 도는 상품이에요. 오래 확인하지 않은 상품부터 보여요. [쿠팡에서 열기]를 누르면 뒤쪽 탭에서 판매가를 읽어
        저장하고 탭이 닫혀요. 여러 개를 연달아 눌러도 돼요. 저장한 가격은 다음 정각 작업에서 가격 기록에 들어가요.
      </p>
      <ExtStatus />
      <p className="mt-2 rounded-2xl bg-surface-2 p-3 text-[13px] leading-relaxed text-muted">
        확장 프로그램 2.3.0 이상이 필요해요. 쿠팡 차단을 막으려고 8~15초에 하나씩, 동시에 2개까지, 하루 150개까지만 열려요. 읽은 가격이 지난 기록의 절반보다 낮거나 두 배보다 높으면 다른 옵션일 수 있어 저장하지 않아요.
      </p>

      {todo === null ? (
        <p className="py-10 text-center text-sm text-muted">불러오는 중…</p>
      ) : (
        <>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[17px] font-extrabold">
              확인할 상품 <span className="text-brand">{left.length}</span>개
              <span className="ml-2 text-[13px] font-semibold text-muted">오늘 직접 확인 {doneToday.length}개</span>
            </h2>

            <div className="flex items-center gap-2">
              {autoOpen && lastWaitSec && (
                <span className="text-xs font-bold text-muted" title="줄에 넣는 간격이에요. 실제로 쿠팡 탭이 열리는 간격은 확장 프로그램이 8~15초로 정해요">
                  줄 넣기 {lastWaitSec}초
                </span>
              )}

              <button
                type="button"
                onClick={handleToggleAutoOpen}
                className={`rounded-xl px-3.5 py-2 text-xs font-extrabold text-white ${
                  autoOpen ? "bg-neutral-800" : "bg-[#e52528]"
                }`}
              >
                {autoOpen ? "자동 열기 중지" : "보이는 목록 자동 열기"}
              </button>
            </div>
          </div>

          <ul className="mt-2 divide-y divide-line">
            {rows.map((t) => (
              <li key={t.id} className={`flex items-center gap-3 py-3 ${opened.includes(t.id) ? "opacity-50" : ""}`}>
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] font-bold text-muted">
                    {t.brand} · 마지막 확인 {t.seen || "없음"}
                    {t.price ? ` · ${t.price.toLocaleString()}원` : ""}
                  </p>
                  <p className="truncate text-[14px]">{t.name}</p>
                </div>
                <a href={t.url} data-open-id={t.id} target="_blank" rel="noopener noreferrer" className="shrink-0 rounded-full bg-[#e52528] px-3.5 py-2 text-[13px] font-extrabold text-white">
                  쿠팡에서 열기
                </a>
              </li>
            ))}
          </ul>
          {rest > 0 && (
            <button type="button" onClick={() => setShow(show + 30)} className="mt-2 w-full rounded-xl border border-line py-2.5 text-sm font-bold">
              30개 더 보기 ({rest}개 남음)
            </button>
          )}
        </>
      )}
    </div>
  );
}