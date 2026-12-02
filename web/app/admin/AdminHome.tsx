"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadReport, type Report } from "./report";
import { CoupangAppReturnToggle } from "@/components/CoupangAppReturn";

/** 관리자 대시보드: 오늘 확인이 필요한 특이사항 */
export function AdminHome() {
  const [r, setR] = useState<Report | null>(null);
  useEffect(() => {
    loadReport().then(setR).catch(() => null);
  }, []);
  if (!r) return <p className="py-16 text-center text-sm text-muted">불러오는 중…</p>;
  const i = r.issues;

  const urgent = [
    i.collectionLate && { tone: "low", title: "가격 수집이 늦어요", body: `마지막 수집 ${i.lastCollected ?? "없음"} · 오늘 ${i.builtAt}. 매일 아침 수집이 실패했을 수 있어요 (GitHub Actions의 collect-prices 확인).` },
    i.held.length > 0 && { tone: "low", title: `성분 수치 보류 ${i.held.length}개`, body: "자동 검사에서 말이 안 되는 값이 나와 화면에 보여 주지 않는 상품이에요. 성분 출처를 확인해 주세요." },
    i.priceJumps.length > 0 && { tone: "butter", title: `가격이 하루 사이 20% 넘게 바뀜 ${i.priceJumps.length}개`, body: "쿠팡 할인·품절·다른 옵션 연결일 수 있어요." },
    i.relinkedToday.length > 0 && { tone: "butter", title: `오늘 다른 쿠팡 상품으로 다시 연결 ${i.relinkedToday.length}개`, body: "원래 쿠팡 상품을 찾지 못해 같은 상품의 다른 판매 상품으로 바꿨어요. 맞는지 한 번 봐 주세요." },
    i.hidden.length > 0 && { tone: "muted", title: `숨긴 상품 ${i.hidden.length}개`, body: "쿠팡에서 찾지 못했거나 관리자가 숨긴 상품이에요. 30일 지나면 자동으로 지워져요 (관리자 숨김은 제외)." },
  ].filter(Boolean) as { tone: string; title: string; body: string }[];

  const tone: Record<string, string> = { low: "bg-low-bg text-low", butter: "bg-butter-soft text-ink", muted: "bg-surface-2 text-ink" };
  const list = (rows: { id: string; name: string; extra?: string }[]) => (
    <ul className="mt-2 divide-y divide-line text-[13px]">
      {rows.slice(0, 30).map((x) => (
        <li key={x.id} className="flex justify-between gap-3 py-1.5">
          <Link href={`/admin/products/?q=${x.id}`} className="truncate hover:underline">
            {x.name}
          </Link>
          {x.extra && <span className="shrink-0 text-muted">{x.extra}</span>}
        </li>
      ))}
      {rows.length > 30 && <li className="py-1.5 text-muted">외 {rows.length - 30}개</li>}
    </ul>
  );

  return (
    <div className="px-5 py-5">
      <h1 className="text-[24px] font-black tracking-tight">관리자</h1>
      <p className="mt-1 text-sm text-muted">
        판매 중 {i.total}개 · 마지막 가격 수집 {i.lastCollected ?? "-"} · 이 보고서는 {i.builtAt} 배포 기준이에요.
      </p>

      <div className="mt-4">
        <CoupangAppReturnToggle />
      </div>

      <section className="mt-5 space-y-2.5">
        <h2 className="text-[17px] font-extrabold">특이사항</h2>
        {urgent.length === 0 && <p className="rounded-2xl bg-mint-soft p-4 text-sm font-bold text-mint">오늘은 확인할 특이사항이 없어요 👍</p>}
        {urgent.map((u) => (
          <div key={u.title} className={`rounded-2xl p-4 ${tone[u.tone]}`}>
            <p className="font-extrabold">{u.title}</p>
            <p className="mt-0.5 text-[13px] opacity-90">{u.body}</p>
          </div>
        ))}
      </section>

      {i.held.length > 0 && (
        <details className="mt-5 rounded-2xl border border-line p-4" open>
          <summary className="cursor-pointer font-extrabold">성분 수치 보류</summary>
          {list(i.held.map((x) => ({ ...x, extra: x.reason })))}
        </details>
      )}
      {i.priceJumps.length > 0 && (
        <details className="mt-3 rounded-2xl border border-line p-4">
          <summary className="cursor-pointer font-extrabold">가격 급변</summary>
          {list(i.priceJumps.map((x) => ({ ...x, extra: `${x.prev.toLocaleString()} → ${x.cur.toLocaleString()}원 (${x.pct > 0 ? "+" : ""}${x.pct}%)` })))}
        </details>
      )}
      {i.relinkedToday.length > 0 && (
        <details className="mt-3 rounded-2xl border border-line p-4">
          <summary className="cursor-pointer font-extrabold">오늘 다시 연결</summary>
          {list(i.relinkedToday)}
        </details>
      )}
      {i.hidden.length > 0 && (
        <details className="mt-3 rounded-2xl border border-line p-4">
          <summary className="cursor-pointer font-extrabold">숨긴 상품</summary>
          {list(i.hidden.map((x) => ({ ...x, extra: `${x.since}부터 · ${x.reason}` })))}
        </details>
      )}

      <section className="mt-6">
        <h2 className="text-[17px] font-extrabold">채워야 할 정보</h2>
        <div className="mt-2 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
          {(
            [
              ["성분표 없음", i.noIngredients, "/admin/products/?f=noing"],
              ["수분 없어 비교 불가", i.notComparable, "/admin/products/?f=nocmp"],
              ["용량 미확인", i.noSize, "/admin/products/?f=nosize"],
              ["가격 이상(숨김)", i.priceHeld?.length ?? 0, "/admin/products/?f=priceheld"],
              ["가격 없음", i.noPrice.length, "/admin/products/?f=noprice"],
            ] as const
          ).map(([k, v, href]) => (
            <Link key={k} href={href} className="rounded-2xl bg-surface-2 px-2 py-3 hover:bg-chip">
              <p className="text-[22px] font-black tabular">{v}</p>
              <p className="text-xs text-muted">{k}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
