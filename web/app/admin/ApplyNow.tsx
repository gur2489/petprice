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

/** [지금 반영]: 관리자 수정을 바로 상품 데이터에 반영하고 배포한다 (GitHub apply-admin 작업) */
export function ApplyNow({ pending }: { pending: number }) {
  const [st, setSt] = useState<State | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api<State>("/api/admin/apply").then(setSt).catch(() => null), []);
  useEffect(() => {
    load();
  }, [load]);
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
        disabled={busy || !!running || pending === 0}
        className="rounded-full bg-brand px-4 py-2 text-sm font-extrabold text-white disabled:opacity-40"
      >
        {running ? "반영하는 중…" : "지금 반영"}
      </button>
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
