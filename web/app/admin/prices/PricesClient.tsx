"use client";

import { useCallback, useEffect, useState } from "react";
import { ExtStatus } from "../ExtStatus";
import { ApplyNow } from "../ApplyNow";
import { AutoOpenButton } from "../AutoOpenButton";
import { openedLast, useOpened } from "../useOpened";

type Todo = { id: string; name: string; brand: string | null; seen: string; price: number; vendorItemId: string; url: string };
type Saved = { vendorItemId: string; readDate: string; readAt: string; price: number | null; soldOut: number };

/** 한국 날짜 (YYYY-MM-DD) */
const kstDate = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);

export function PricesClient() {
  const [todo, setTodo] = useState<Todo[] | null>(null);
  const [saved, setSaved] = useState<Record<string, Saved>>({});
  const [show, setShow] = useState(30);
  const [ignoreBefore, setIgnoreBefore] = useState("");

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
      .then((d: { items: Todo[]; ignoreBefore?: string }) => {
        setTodo(d.items);
        setIgnoreBefore(d.ignoreBefore ?? "");
      })
      .catch(() => setTodo([]));
    refresh();
    const onFocus = () => refresh();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  const today = kstDate();
  // 무시하기로 한 시각(ignoreBefore) 전에 저장된 값은 '확인함'으로 치지 않는다 (와우 회원가로 읽힌 값 등)
  const valid = (vid: string) => !!saved[vid] && (!ignoreBefore || saved[vid].readAt >= ignoreBefore);
  const left = todo?.filter((t) => t.seen !== today && !valid(t.vendorItemId)) ?? [];
  const doneToday = todo?.filter((t) => valid(t.vendorItemId)) ?? [];
  const opened = useOpened();
  const { rows, rest } = openedLast(left, opened, show);

  const needMore = useCallback((n: number) => setShow((prev) => Math.max(prev, n)), []);

  return (
    <div className="px-5 py-6">
      <h1 className="text-[24px] font-black tracking-tight">가격 확인</h1>
      <p className="mt-1 text-sm leading-relaxed text-muted">
        쿠팡 검색 API 한도 때문에 자동 수집이 다 못 도는 상품이에요. 오래 확인하지 않은 상품부터 보여요. [쿠팡에서 열기]를 누르면 뒤쪽 탭에서 판매가를 읽어
        저장하고 탭이 닫혀요. 여러 개를 연달아 눌러도 돼요. 저장한 가격은 다음 정각 작업에서 가격 기록에 들어가요.
      </p>
      <ExtStatus />
      <ApplyNow />
      <p className="mt-2 rounded-2xl bg-surface-2 p-3 text-[13px] leading-relaxed text-muted">
        <b>쿠팡에서 로그아웃한 상태(또는 쿠팡에 로그인하지 않은 브라우저 프로필)에서 써 주세요.</b> 로그인하면 와우 회원가가 보여 일반 가격과 섞여서, 로그인 상태에서는 저장하지 않아요. 확장 프로그램 2.3.1 이상이 필요해요. 쿠팡 차단을 막으려고 8~15초에 하나씩, 동시에 2개까지, 하루 150개까지만 열려요. 읽은 가격이 지난 기록의 절반보다 낮거나 두 배보다 높으면 다른 옵션일 수 있어 저장하지 않아요.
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

            <AutoOpenButton rows={rows} left={left} opened={opened} onNeedMore={needMore} />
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