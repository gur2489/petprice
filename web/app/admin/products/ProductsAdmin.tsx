"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/community";
import { ACTION_LABEL, loadEdits, loadReport, type AdminProduct, type Edit, type Report } from "../report";
import { ApplyNow } from "../ApplyNow";

const FILTERS = [
  ["all", "전체"],
  ["hidden", "숨김"],
  ["held", "성분 보류"],
  ["noing", "성분표 없음"],
  ["nocmp", "비교 불가(수분 없음)"],
  ["nosize", "용량 미확인"],
  ["priceheld", "가격 이상"],
  ["sizeconflict", "용량 불일치"],
  ["noprice", "가격 없음"],
  ["note", "메모 있음"],
] as const;
type Filter = (typeof FILTERS)[number][0];

/** 상품 + 관리자 메모 (메모는 공개 보고서에 없고, 로그인한 관리자만 받는 수정 목록에서 가장 최근 메모를 쓴다) */
type Row = AdminProduct & { note: string | null };

const match: Record<Filter, (p: Row) => boolean> = {
  all: () => true,
  hidden: (p) => !!p.inactive,
  held: (p) => !!p.held,
  noing: (p) => !p.hasIngredients,
  nocmp: (p) => p.hasIngredients && !p.comparable,
  nosize: (p) => p.price !== null && !p.unit,
  priceheld: (p) => !!p.priceHeld && !p.inactive,
  sizeconflict: (p) => !!p.sizeConflict && !p.inactive,
  noprice: (p) => p.price === null && !p.priceHeld && !p.inactive,
  note: (p) => !!p.note,
};

/** 관리자: 상품 관리. 저장한 수정은 다음 날 아침 작업이 상품 데이터에 반영하고 사이트를 다시 배포한다. */
export function ProductsAdmin() {
  const sp = useSearchParams();
  const [report, setReport] = useState<Report | null>(null);
  const [edits, setEdits] = useState<Edit[]>([]);
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [filter, setFilter] = useState<Filter>((sp.get("f") as Filter) || "all");
  const [open, setOpen] = useState<string | null>(sp.get("q"));
  const [msg, setMsg] = useState("");

  const refreshEdits = useCallback(() => loadEdits().then(setEdits), []);
  useEffect(() => {
    loadReport().then(setReport).catch(() => null);
    refreshEdits();
  }, [refreshEdits]);

  const applied = report?.issues.appliedLastId ?? 0;
  const pending = edits.filter((e) => e.id > applied);
  const pendingBy = useMemo(() => {
    const m = new Map<string, Edit[]>();
    for (const e of pending) m.set(e.productId, [...(m.get(e.productId) ?? []), e]);
    return m;
  }, [pending]);

  const rows: Row[] = useMemo(() => {
    const notes = new Map<string, string>();
    for (const e of edits) if (e.action === "note") notes.set(e.productId, e.value ?? "");
    return (report?.products ?? []).map((p) => ({ ...p, note: notes.get(p.id) || null }));
  }, [report, edits]);

  const list = useMemo(() => {
    if (!report) return [];
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return rows
      .filter(match[filter])
      .filter((p) => words.every((w) => `${p.id} ${p.brand ?? ""} ${p.name}`.toLowerCase().includes(w)))
      .slice(0, 200);
  }, [report, rows, q, filter]);

  const save = async (productId: string, action: string, value?: string | null) => {
    setMsg("");
    try {
      await api("/api/admin/edits", { method: "POST", body: { productId, action, value: value ?? null } });
      setMsg(`저장했어요: ${ACTION_LABEL[action]} ([지금 반영]을 누르거나 내일 아침 반영)`);
      refreshEdits();
    } catch (e) {
      setMsg((e as Error).message);
    }
  };
  const cancel = async (id: number) => {
    try {
      await api(`/api/admin/edits?id=${id}`, { method: "DELETE" });
      refreshEdits();
    } catch (e) {
      setMsg((e as Error).message);
    }
  };
  const ask = (label: string, init = "") => {
    const v = window.prompt(label, init);
    return v === null ? null : v.trim();
  };

  if (!report) return <p className="py-16 text-center text-sm text-muted">불러오는 중…</p>;

  return (
    <div className="px-5 py-5">
      <h1 className="text-[24px] font-black tracking-tight">상품 관리</h1>
      <p className="mt-1 text-[13px] leading-relaxed text-muted">
        여기서 저장한 수정은 <b className="text-ink">[지금 반영]</b>을 누르면 5분 정도 뒤, 누르지 않으면 다음 날 아침 가격 수집 때 사이트에 반영돼요. 반영 전에는 취소할 수 있어요.
      </p>

      {pending.length > 0 && (
        <div className="mt-4 rounded-2xl bg-butter-soft p-4">
          <p className="text-sm font-extrabold">반영 대기 {pending.length}건</p>
          <ul className="mt-2 space-y-1 text-[13px]">
            {pending.map((e) => {
              const p = report.products.find((x) => x.id === e.productId);
              return (
                <li key={e.id} className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate">
                    <b>{ACTION_LABEL[e.action] ?? e.action}</b> · {p?.name ?? e.productId}
                    {e.value ? ` → ${e.value}` : ""}
                  </span>
                  <button type="button" onClick={() => cancel(e.id)} className="shrink-0 text-xs font-bold text-muted underline">
                    취소
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {pending.length === 0 && <p className="mt-3 text-[13px] text-muted">반영 대기 중인 수정이 없어요.</p>}
      <ApplyNow pending={pending.length} />
      {msg && <p className="mt-3 text-sm font-semibold text-brand">{msg}</p>}

      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="상품명·브랜드·상품번호 검색"
        className="mt-4 w-full rounded-xl bg-surface-2 px-4 py-3 text-[15px] outline-none focus:ring-2 focus:ring-brand"
      />
      <div className="-mx-5 mt-3 flex gap-1.5 overflow-x-auto px-5 [scrollbar-width:none]">
        {FILTERS.map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilter(k)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-[13px] font-bold ${filter === k ? "bg-ink text-bg" : "bg-surface-2 text-muted"}`}
          >
            {label} <span className="tabular opacity-70">{rows.filter(match[k]).length}</span>
          </button>
        ))}
      </div>

      <ul className="mt-3 divide-y divide-line">
        {list.map((p) => {
          const isOpen = open === p.id;
          const pend = pendingBy.get(p.id);
          return (
            <li key={p.id} className="py-3">
              <button type="button" onClick={() => setOpen(isOpen ? null : p.id)} className="flex w-full items-start gap-3 text-left">
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] font-bold text-muted">
                    {p.brand} · {p.categoryName} · <span className="font-mono">{p.id}</span>
                  </p>
                  <p className={`text-[14px] leading-snug ${p.inactive ? "text-muted line-through" : ""}`}>{p.name}</p>
                  <p className="mt-1 flex flex-wrap gap-1 text-[11px] font-bold">
                    {p.inactive && <span className="rounded bg-surface-2 px-1.5 py-0.5 text-muted">숨김 {p.inactive.manual ? "(관리자)" : "(쿠팡에서 못 찾음)"}</span>}
                    {p.held && <span className="rounded bg-low-bg px-1.5 py-0.5 text-low">성분 보류</span>}
                    {p.priceHeld && <span className="rounded bg-low-bg px-1.5 py-0.5 text-low">가격 이상 (숨김)</span>}
                    {p.sizeConflict && (
                      <span className="rounded bg-low-bg px-1.5 py-0.5 text-low">
                        용량 불일치: 페이지 {p.sizeConflict.page.toLocaleString()}g / 옵션명 {p.sizeConflict.name.toLocaleString()}g
                      </span>
                    )}
                    {!p.hasIngredients && <span className="rounded bg-surface-2 px-1.5 py-0.5 text-muted">성분표 없음</span>}
                    {p.hasIngredients && !p.comparable && <span className="rounded bg-surface-2 px-1.5 py-0.5 text-muted">수분 없음</span>}
                    {p.price !== null && !p.unit && <span className="rounded bg-surface-2 px-1.5 py-0.5 text-muted">용량 미확인</span>}
                    {p.note && <span className="rounded bg-lilac-soft px-1.5 py-0.5 text-lilac">메모</span>}
                    {pend && <span className="rounded bg-butter-soft px-1.5 py-0.5">반영 대기 {pend.length}</span>}
                  </p>
                </div>
                <span className="shrink-0 text-right text-[13px] font-bold tabular">
                  {p.price !== null ? `${p.price.toLocaleString()}원` : p.priceHeld ? <span className="text-low line-through">{p.priceHeld.price.toLocaleString()}원</span> : "-"}
                  {p.unit && <span className="block text-[11px] font-normal text-muted">{p.unit}</span>}
                </span>
              </button>

              {isOpen && (
                <div className="mt-3 rounded-2xl bg-surface-2 p-3.5 text-[13px]">
                  <dl className="grid grid-cols-[88px_1fr] gap-x-2 gap-y-1">
                    <dt className="text-muted">가격 기준</dt>
                    <dd>{p.priceAsOf ?? "-"}</dd>
                    <dt className="text-muted">쿠팡 연결</dt>
                    <dd>
                      {p.linkedBy ?? "-"} {p.linkedAt ? `(${p.linkedAt})` : ""} · 옵션 {p.vendorItemId ?? "-"}
                    </dd>
                    <dt className="text-muted">용량 출처</dt>
                    <dd>{p.gramsSource ?? (p.unit ? "상품명" : "-")}</dd>
                    {p.priceHeld && (
                      <>
                        <dt className="text-muted">가격 이상</dt>
                        <dd className="text-low">
                          {p.priceHeld.reason}. 쿠팡 링크에서 실제 가격을 확인하고, 맞으면 [가격 맞음], 다른 옵션이면 [쿠팡 주소 바꾸기]를 눌러 주세요.
                        </dd>
                      </>
                    )}
                    {p.held && (
                      <>
                        <dt className="text-muted">보류 이유</dt>
                        <dd className="text-low">{p.held}</dd>
                      </>
                    )}
                    {p.inactive && (
                      <>
                        <dt className="text-muted">숨김</dt>
                        <dd>
                          {p.inactive.since}부터 · {p.inactive.reason}
                        </dd>
                      </>
                    )}
                    {p.note && (
                      <>
                        <dt className="text-muted">메모</dt>
                        <dd>{p.note}</dd>
                      </>
                    )}
                  </dl>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <Link href={`/p/${p.id}/`} target="_blank" className="rounded-full bg-surface px-3 py-1.5 font-bold">
                      상품 페이지
                    </Link>
                    <a href={p.link} target="_blank" rel="noopener noreferrer" className="rounded-full bg-surface px-3 py-1.5 font-bold">
                      쿠팡 링크
                    </a>
                    {p.heldByCheck && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm("성분 출처가 이 상품과 같은 제품이 맞나요? 맞으면 성분을 다시 보여 줘요.")) save(p.id, "ingredientOk");
                          }}
                          className="rounded-full bg-mint px-3 py-1.5 font-bold text-white"
                        >
                          성분 맞음
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm("이 상품의 성분을 지우고 자동으로 다시 채우지 않게 할까요?")) save(p.id, "ingredientClear");
                          }}
                          className="rounded-full bg-low-bg px-3 py-1.5 font-bold text-low"
                        >
                          성분 지우기
                        </button>
                      </>
                    )}
                    {p.priceHeld && (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`쿠팡에서 ${p.priceHeld!.price.toLocaleString()}원이 맞나요? 맞으면 이 가격을 사이트에 다시 보여 줘요.`)) save(p.id, "priceOk", String(p.priceHeld!.price));
                        }}
                        className="rounded-full bg-mint px-3 py-1.5 font-bold text-white"
                      >
                        가격 맞음
                      </button>
                    )}
                    {p.inactive ? (
                      <button type="button" onClick={() => save(p.id, "show")} className="rounded-full bg-mint px-3 py-1.5 font-bold text-white">
                        되살리기
                      </button>
                    ) : (
                      <button type="button" onClick={() => save(p.id, "hide")} className="rounded-full bg-ink px-3 py-1.5 font-bold text-bg">
                        숨기기
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const v = ask("새 상품명", p.name);
                        if (v && v !== p.name) save(p.id, "rename", v);
                      }}
                      className="rounded-full bg-surface px-3 py-1.5 font-bold"
                    >
                      이름 바꾸기
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const v = ask("총 중량을 g 단위 숫자로 (예: 4kg 이면 4000)");
                        if (v) save(p.id, "grams", v);
                      }}
                      className="rounded-full bg-surface px-3 py-1.5 font-bold"
                    >
                      총 중량 입력
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const v = ask("다시 연결할 쿠팡 상품 주소 (https://www.coupang.com/vp/products/…)");
                        if (v) save(p.id, "coupangUrl", v);
                      }}
                      className="rounded-full bg-surface px-3 py-1.5 font-bold"
                    >
                      쿠팡 주소 바꾸기
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const v = ask("관리자 메모 (비우면 지움)", p.note ?? "");
                        if (v !== null) save(p.id, "note", v);
                      }}
                      className="rounded-full bg-surface px-3 py-1.5 font-bold"
                    >
                      메모
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm("이 상품을 사이트에서 빼고 다시 등록되지 않게 할까요? (되돌리려면 직접 수정이 필요해요)")) save(p.id, "block");
                      }}
                      className="rounded-full bg-low-bg px-3 py-1.5 font-bold text-low"
                    >
                      사이트에서 제외
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {list.length === 200 && <p className="py-3 text-center text-xs text-muted">200개까지 보여요. 검색으로 좁혀 주세요.</p>}
    </div>
  );
}
