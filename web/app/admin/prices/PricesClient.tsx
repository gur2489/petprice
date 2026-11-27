"use client";

import { useEffect, useState } from "react";
import { ExtStatus } from "../ExtStatus";
import { openedLast, useOpened } from "../useOpened";

type Todo = { id: string; name: string; brand: string | null; seen: string; price: number; vendorItemId: string; url: string };
type Saved = { vendorItemId: string; readDate: string; price: number | null; soldOut: number };

/** 한국 날짜 (YYYY-MM-DD) */
const kstDate = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);

/**
 * 관리자: 가격 직접 확인.
 * 쿠팡 검색 API에는 시간당 한도가 있어 자동 수집이 하루에 다 못 도는 상품이 있다.
 * [쿠팡에서 열기]를 누르면 쿠팡 상품 페이지가 뒤쪽 탭으로 열리고, 멍냥밥 확장 프로그램이 판매가를 읽어 저장한 뒤 탭을 닫는다.
 * 저장한 가격은 매시간 작업이 가격 기록에 넣는다 (자동 수집과 똑같이 그래프에 쌓인다).
 */
export function PricesClient() {
  const [todo, setTodo] = useState<Todo[] | null>(null);
  const [saved, setSaved] = useState<Record<string, Saved>>({});
  const [show, setShow] = useState(30);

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
  // 오늘 이미 자동으로 확인한 상품은 뺀다 (목록은 하루 두 번 배포 때 새로 만들어진다)
  const left = todo?.filter((t) => t.seen !== today && !saved[t.vendorItemId]) ?? [];
  const doneToday = todo?.filter((t) => saved[t.vendorItemId]) ?? [];
  // [쿠팡에서 열기]를 누른 상품은 목록 맨 뒤로 (저장되면 다음 새로 고침 때 목록에서 빠진다)
  const opened = useOpened();
  const { rows, rest } = openedLast(left, opened, show);

  return (
    <div className="px-5 py-6">
      <h1 className="text-[24px] font-black tracking-tight">가격 확인</h1>
      <p className="mt-1 text-sm leading-relaxed text-muted">
        쿠팡 검색 API 한도 때문에 자동 수집이 다 못 도는 상품이에요. 오래 확인하지 않은 상품부터 보여요. [쿠팡에서 열기]를 누르면 뒤쪽 탭에서 판매가를 읽어
        저장하고 탭이 닫혀요. 여러 개를 연달아 눌러도 돼요. 저장한 가격은 다음 정각 작업에서 가격 기록에 들어가요.
      </p>
      <ExtStatus />
      <p className="mt-2 rounded-2xl bg-surface-2 p-3 text-[13px] leading-relaxed text-muted">
        확장 프로그램 2.1.0 이상이 필요해요. 읽은 가격이 지난 기록의 절반보다 낮거나 두 배보다 높으면 다른 옵션일 수 있어 저장하지 않아요.
      </p>

      {todo === null ? (
        <p className="py-10 text-center text-sm text-muted">불러오는 중…</p>
      ) : (
        <>
          <h2 className="mt-6 text-[17px] font-extrabold">
            확인할 상품 <span className="text-brand">{left.length}</span>개
            <span className="ml-2 text-[13px] font-semibold text-muted">오늘 직접 확인 {doneToday.length}개</span>
          </h2>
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
