"use client";

import { useEffect, useState } from "react";
import { ExtStatus } from "../ExtStatus";
import { ApplyNow } from "../ApplyNow";

type CatalogItem = { aboutpetId: string; brand: string; name: string; category: string; url: string };
type QueryItem = { query: string; url: string };
type Added = { id: number; vendorItemId: string; title: string; price: number; category: string; brand: string | null; aboutpetId: string | null; createdAt: string };

const CAT_LABEL: Record<string, string> = {
  "dog-food": "강아지 사료", "cat-food": "고양이 사료", "dog-supplement": "강아지 영양제", "cat-supplement": "고양이 영양제",
  "dog-treat": "강아지 간식", "cat-treat": "고양이 간식", "dog-goods": "강아지 용품", "cat-goods": "고양이 용품",
};

/**
 * 관리자: 상품 직접 추가.
 * 쿠팡 검색 API 한도 때문에 자동 등록을 멈춘 동안, 등록하려던 후보를 쿠팡 검색 화면으로 열어 관리자가 직접 고른다.
 * 1) [쿠팡에서 찾기] → 쿠팡 검색 결과에서 맞는 상품(용량 옵션까지)을 연다
 * 2) 확장 프로그램 아이콘 → [멍냥밥에 추가] (분류·브랜드·성분표 연결이 미리 채워진다)
 * 3) 다음 정각 작업(또는 대시보드 [지금 반영])이 파트너스 링크를 만들어 사이트에 등록하고 성분을 채운다
 */
export function AddsClient() {
  const [todo, setTodo] = useState<{ catalog: CatalogItem[]; queries: QueryItem[] } | null>(null);
  const [added, setAdded] = useState<Added[]>([]);
  const [tab, setTab] = useState<"catalog" | "queries">("catalog");
  const [show, setShow] = useState(40);
  const [clicked, setClicked] = useState<Set<string>>(new Set());

  const refresh = () =>
    fetch("/api/adds", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { items?: Added[] }) => setAdded(d.items ?? []))
      .catch(() => null);

  useEffect(() => {
    fetch("/add-todo.json")
      .then((r) => r.json())
      .then(setTodo)
      .catch(() => setTodo({ catalog: [], queries: [] }));
    refresh();
    const onFocus = () => refresh();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  const mark = (key: string) => setClicked((s) => new Set(s).add(key));
  const items = tab === "catalog" ? (todo?.catalog ?? []) : (todo?.queries ?? []);

  return (
    <div className="px-5 py-6">
      <h1 className="text-[24px] font-black tracking-tight">상품 추가</h1>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm leading-relaxed text-muted">
        <li>[쿠팡에서 찾기]를 누르면 쿠팡 검색 화면이 새 탭으로 열려요.</li>
        <li>맞는 상품을 열고 용량 옵션까지 고른 뒤, 브라우저의 멍냥밥 확장 프로그램 아이콘을 눌러 [멍냥밥에 추가]를 눌러요.</li>
        <li>다음 정각 작업(또는 대시보드의 [지금 반영])에서 사이트에 들어가고, 성분표가 있으면 자동으로 채워져요.</li>
      </ol>
      <ExtStatus />
      <ApplyNow />
      <p className="mt-2 rounded-2xl bg-surface-2 p-3 text-[13px] leading-relaxed text-muted">
        확장 프로그램 2.4.0 이상이 필요해요. 쿠팡 페이지는 하루 30개 안에서 천천히 열어 주세요 (많이 열면 쿠팡이 접속을 막아요). 습식·간식·묶음(+증정) 상품은 비교가 어려워서 건식 사료·영양제 단품을 골라 주세요.
      </p>

      <div className="mt-5 flex gap-2">
        {(
          [
            ["catalog", `성분표 있는 제품 ${todo?.catalog.length ?? 0}`],
            ["queries", `검색어 ${todo?.queries.length ?? 0}`],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => {
              setTab(k);
              setShow(40);
            }}
            className={`rounded-full px-3.5 py-1.5 text-sm font-bold ${tab === k ? "bg-ink text-bg" : "bg-surface-2 text-muted"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-[12px] text-muted">
        {tab === "catalog"
          ? "어바웃펫에 국내 등록 성분표가 있는 제품이에요. 쿠팡에서 같은 제품을 찾아 추가하면 성분이 자동으로 채워질 가능성이 높아요."
          : "쿠팡 기준으로 찾으려던 검색어예요. 성분은 공식 홈페이지·어바웃펫에 같은 제품이 있을 때만 채워져요."}
      </p>

      {todo === null ? (
        <p className="py-10 text-center text-sm text-muted">불러오는 중…</p>
      ) : (
        <>
          <ul className="mt-2 divide-y divide-line">
            {items.slice(0, show).map((t) => {
              const key = "aboutpetId" in t ? t.aboutpetId : t.query;
              const data = "aboutpetId" in t ? { aboutpetId: t.aboutpetId, brand: t.brand, name: t.name, category: t.category } : { name: t.query };
              return (
                <li key={key} className={`flex items-center gap-3 py-3 ${clicked.has(key) ? "opacity-45" : ""}`}>
                  <div className="min-w-0 flex-1">
                    {"aboutpetId" in t && <p className="text-[12px] font-bold text-muted">{CAT_LABEL[t.category] ?? t.category}</p>}
                    <p className="truncate text-[14px]">{"aboutpetId" in t ? t.name : t.query}</p>
                  </div>
                  <a
                    href={t.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-mnbap-add={JSON.stringify(data)}
                    onClick={() => mark(key)}
                    className="shrink-0 rounded-full bg-[#e52528] px-3.5 py-2 text-[13px] font-extrabold text-white"
                  >
                    쿠팡에서 찾기
                  </a>
                </li>
              );
            })}
          </ul>
          {items.length > show && (
            <button type="button" onClick={() => setShow(show + 40)} className="mt-2 w-full rounded-xl border border-line py-2.5 text-sm font-bold">
              40개 더 보기 ({items.length - show}개 남음)
            </button>
          )}
        </>
      )}

      {added.length > 0 && (
        <>
          <h2 className="mt-8 text-[17px] font-extrabold">추가 요청한 상품 {added.length}개</h2>
          <ul className="mt-2 divide-y divide-line text-[13px]">
            {[...added].reverse().map((a) => (
              <li key={a.id} className="py-2">
                <p className="truncate">{a.title}</p>
                <p className="text-muted">
                  {CAT_LABEL[a.category] ?? a.category} · {a.price.toLocaleString()}원{a.aboutpetId ? " · 성분표 연결" : ""} · {a.createdAt.slice(0, 16)}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
