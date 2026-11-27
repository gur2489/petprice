"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/community";

type Run = { status: string; conclusion: string | null; createdAt: string; url: string };
type State = { ready: boolean; run?: Run | null; error?: string };

const STATUS: Record<string, string> = {
  queued: "대기 중",
  in_progress: "반영·배포 중 (5분 정도)",
  completed: "끝남",
};

type Extra = { prices: number; adds: number };

/** 아직 사이트에 반영되지 않은 '직접 확인한 가격'과 '추가한 상품' 수.
 *  가격: 오늘 저장한 값 중 사이트의 마지막 확인 날짜보다 새것 (price-todo.json 은 배포 때 만들어진다)
 *  상품: 추가 요청 번호가 마지막으로 반영한 번호(admin-report.json)보다 큰 것 */
async function loadExtra(): Promise<Extra> {
  const get = (u: string) => fetch(u, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const [manual, todo, adds, report] = await Promise.all([get("/api/manual-prices"), get("/price-todo.json"), get("/api/adds"), get("/admin-report.json")]);
  const seen = new Map<string, string>(((todo?.items ?? []) as { vendorItemId: string; seen: string }[]).map((x) => [String(x.vendorItemId), x.seen]));
  const ignoreBefore: string = todo?.ignoreBefore ?? ""; // 이 시각 전에 저장된 직접 확인 가격은 쓰지 않는다
  const prices = ((manual?.items ?? []) as { vendorItemId: string; readDate: string; readAt: string; soldOut: number }[]).filter(
    (x) => !x.soldOut && x.readAt >= ignoreBefore && seen.has(String(x.vendorItemId)) && x.readDate > (seen.get(String(x.vendorItemId)) || ""),
  ).length;
  const appliedAdds = report?.issues?.addsAppliedLastId ?? 0;
  const addsN = ((adds?.items ?? []) as { id: number }[]).filter((x) => x.id > appliedAdds).length;
  return { prices, adds: addsN };
}

/** [지금 반영]: 관리자 수정·직접 확인한 가격·추가한 상품을 바로 상품 데이터에 반영하고 배포한다 (GitHub apply-admin 작업)
 *  pending: 상품 관리 화면이 아는 '반영 대기 수정' 수 (다른 화면에서는 생략) */
export function ApplyNow({ pending = 0 }: { pending?: number }) {
  const [st, setSt] = useState<State | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [extra, setExtra] = useState<Extra>({ prices: 0, adds: 0 });

  const load = useCallback(() => api<State>("/api/admin/apply").then(setSt).catch(() => null), []);
  useEffect(() => {
    load();
    const refreshExtra = () => loadExtra().then(setExtra);
    refreshExtra();
    window.addEventListener("focus", refreshExtra);
    return () => window.removeEventListener("focus", refreshExtra);
  }, [load]);
  const total = pending + extra.prices + extra.adds;
  // 진행 중이면 15초마다 상태를 다시 본다
  const running = st?.run && st.run.status !== "completed";
  useEffect(() => {
    if (!running) return;
    const t = setInterval(load, 15_000);
    return () => clearInterval(t);
  }, [running, load]);

  const start = async () => {
    setBusy(true);
    setMsg("");
    try {
      await api("/api/admin/apply", { method: "POST" });
      setMsg("반영을 시작했어요. 5분 정도 뒤 새로고침하면 사이트에 보여요.");
      setTimeout(load, 4000);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (st && !st.ready)
    return <p className="mt-2 text-xs text-muted">[지금 반영]을 쓰려면 Cloudflare에 GITHUB_TOKEN 설정이 필요해요. 그 전까지는 다음 날 아침 자동으로 반영돼요.</p>;

  const r = st?.run;
  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={start}
        disabled={busy || !!running || total === 0}
        className="rounded-full bg-brand px-4 py-2 text-sm font-extrabold text-white disabled:opacity-40"
      >
        {running ? "반영하는 중…" : "지금 반영"}
      </button>
      <p className="mt-1.5 text-xs text-muted">
        {total === 0
          ? "반영할 것이 없어요."
          : `반영 대기: ${[pending && `수정 ${pending}건`, extra.prices && `직접 확인한 가격 ${extra.prices}개`, extra.adds && `추가한 상품 ${extra.adds}개`].filter(Boolean).join(" · ")}`}
      </p>
      {r && (
        <p className="mt-1.5 text-xs text-muted">
          마지막 반영 작업: {new Date(r.createdAt).toLocaleString("ko-KR")} · {STATUS[r.status] ?? r.status}
          {r.status === "completed" && (r.conclusion === "success" ? " ✓" : ` (${r.conclusion})`)} ·{" "}
          <a href={r.url} target="_blank" rel="noopener noreferrer" className="underline">
            기록
          </a>
        </p>
      )}
      {st?.error && <p className="mt-1 text-xs text-low">{st.error}</p>}
      {msg && <p className="mt-1.5 text-xs font-semibold text-brand">{msg}</p>}
    </div>
  );
}
