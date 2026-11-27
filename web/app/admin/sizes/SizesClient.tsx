"use client";

import { useEffect, useState } from "react";
import { ExtStatus } from "../ExtStatus";
import { openedLast, useOpened } from "../useOpened";
import { AutoOpenButton } from "../AutoOpenButton";

type Todo = { id: string; name: string; brand: string | null; price: number; vendorItemId: string; url: string };
type Saved = { vendorItemId: string; grams: number; unitPrice: number; readAt: string };

/**
 * 관리자: 용량을 모르는 상품 목록.
 * [쿠팡에서 열기]를 누르면 쿠팡 상품 페이지가 열리고, 멍냥밥 확장 프로그램이 화면의 총 중량·100g당 가격을 읽어 저장한다.
 * 저장된 값은 다음 날 아침 가격 수집 때 사이트에 반영된다.
 */
export function SizesClient() {
  const [todo, setTodo] = useState<Todo[] | null>(null);
  const [saved, setSaved] = useState<Record<string, Saved>>({});
  const [token, setToken] = useState<string | null>(null);
  const [msg, setMsg] = useState("");

  const refresh = () =>
    fetch("/api/sizes", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { items?: Saved[] }) => setSaved(Object.fromEntries((d.items ?? []).map((x) => [x.vendorItemId, x]))))
      .catch(() => null);

  useEffect(() => {
    fetch("/size-todo.json")
      .then((r) => r.json())
      .then((d: { items: Todo[] }) => setTodo(d.items))
      .catch(() => setTodo([]));
    refresh();
    // 다른 탭에서 저장하고 돌아오면 목록을 새로 고친다
    const onFocus = () => refresh();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  const makeToken = async () => {
    setMsg("");
    const r = await fetch("/api/admin/size-token", { method: "POST" });
    const d = await r.json().catch(() => ({}));
    if (r.ok && d.token) setToken(d.token);
    else setMsg(d.error ?? "키를 만들지 못했어요. 관리자 계정으로 로그인했는지 확인해 주세요.");
  };

  const left = todo?.filter((t) => !saved[t.vendorItemId]) ?? [];
  // [쿠팡에서 열기]를 누른 상품은 목록 맨 뒤로 (저장되면 '저장됨'으로 옮겨진다)
  const opened = useOpened();
  const { rows } = openedLast(left, opened);
  const done = todo?.filter((t) => saved[t.vendorItemId]) ?? [];

  return (
    <div className="px-5 py-6">
      <h1 className="text-[24px] font-black tracking-tight">용량 확인</h1>
      <p className="mt-1 text-sm leading-relaxed text-muted">
        쿠팡 API에는 옵션 용량이 없어서, 쿠팡 상품 페이지의 총 중량과 100g당 가격을 확장 프로그램으로 읽어 저장해요. [쿠팡에서 열기]를 누르고, 페이지에
        &lsquo;멍냥밥에 저장됨&rsquo;이 뜨면 탭을 닫으면 돼요. 저장한 값은 다음 날 아침에 사이트에 반영돼요.
      </p>

      <ExtStatus />
      <div className="mt-4 rounded-2xl bg-surface-2 p-4 text-sm">
        <b>확장 프로그램 키</b>
        <p className="mt-1 text-muted">처음 한 번만: 키를 만들어 확장 프로그램 설정에 붙여 넣어 주세요. 키는 지금 한 번만 보여요.</p>
        {token ? (
          <p className="mt-2 break-all rounded-xl bg-surface p-3 font-mono text-[13px] select-all">{token}</p>
        ) : (
          <button type="button" onClick={makeToken} className="mt-2 rounded-full bg-brand px-4 py-2 font-bold text-white">
            키 만들기
          </button>
        )}
        {msg && <p className="mt-2 font-semibold text-low">{msg}</p>}
      </div>

      {todo === null ? (
        <p className="py-10 text-center text-sm text-muted">불러오는 중…</p>
      ) : (
        <>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[17px] font-extrabold">
              확인할 상품 <span className="text-brand">{left.length}</span>개
            </h2>
            <AutoOpenButton rows={rows} left={left} opened={opened} />
          </div>
          <ul className="mt-2 divide-y divide-line">
            {rows.map((t) => (
              <li key={t.id} className={`flex items-center gap-3 py-3 ${opened.includes(t.id) ? "opacity-50" : ""}`}>
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] font-bold text-muted">{t.brand}</p>
                  <p className="truncate text-[14px]">{t.name}</p>
                </div>
                <a href={t.url} data-open-id={t.id} target="_blank" rel="noopener noreferrer" className="shrink-0 rounded-full bg-[#e52528] px-3.5 py-2 text-[13px] font-extrabold text-white">
                  쿠팡에서 열기
                </a>
              </li>
            ))}
          </ul>
          {done.length > 0 && (
            <>
              <h2 className="mt-6 text-[17px] font-extrabold">저장됨 {done.length}개</h2>
              <ul className="mt-2 divide-y divide-line text-[13px] text-muted">
                {done.map((t) => (
                  <li key={t.id} className="flex justify-between gap-3 py-2">
                    <span className="truncate">{t.name}</span>
                    <span className="shrink-0 tabular">
                      {saved[t.vendorItemId].grams.toLocaleString()}g · 100g당 {saved[t.vendorItemId].unitPrice.toLocaleString()}원
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </div>
  );
}
