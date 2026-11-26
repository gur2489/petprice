"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/community";
import { loadEdits, loadReport, type AdminProduct, type Edit, type Report } from "../report";
import { ApplyNow } from "../ApplyNow";

type Candidate = {
  id: number;
  productId: string;
  imageUrl: string;
  crop: string | null;
  valueJson: string;
  ingredients: string | null;
  text: string | null;
  createdAt: string;
};

const FIELDS: [string, string][] = [
  ["protein", "조단백"],
  ["fat", "조지방"],
  ["fiber", "조섬유"],
  ["ash", "조회분"],
  ["moisture", "수분"],
  ["calcium", "칼슘"],
  ["phosphorus", "인"],
];

/** 성분표 이미지에서 성분 부분이 보이도록 스크롤해 둔 상자 */
function CropView({ url, crop }: { url: string; crop: { y: number; h: number; width: number } | null }) {
  const box = useRef<HTMLDivElement>(null);
  const onLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    if (!box.current || !crop) return;
    const scale = e.currentTarget.clientWidth / (crop.width || e.currentTarget.naturalWidth);
    box.current.scrollTop = Math.max(0, crop.y * scale - 20);
  };
  return (
    <div ref={box} className="h-[420px] overflow-auto rounded-xl border border-line bg-white">
      {/* eslint-disable-next-line @next/next/no-img-element -- 쿠팡 상세 이미지를 그대로 보여 준다 (관리자 확인용) */}
      <img src={url} alt="쿠팡 상세 성분표" onLoad={onLoad} className="w-full" referrerPolicy="no-referrer" />
    </div>
  );
}

function CandidateCard({ c, product, onDone }: { c: Candidate; product: AdminProduct | undefined; onDone: (msg: string) => void }) {
  const init = JSON.parse(c.valueJson) as Record<string, number>;
  const [vals, setVals] = useState<Record<string, string>>(Object.fromEntries(FIELDS.map(([k]) => [k, init[k] !== undefined ? String(init[k]) : ""])));
  const [ing, setIng] = useState(c.ingredients ?? "");
  const [err, setErr] = useState("");
  const crop = c.crop ? JSON.parse(c.crop) : null;
  const sum = ["protein", "fat", "fiber", "ash", "moisture"].reduce((a, k) => a + (Number(vals[k]) || 0), 0);

  const confirm = async () => {
    setErr("");
    const nutrition = Object.fromEntries(FIELDS.filter(([k]) => vals[k].trim() !== "").map(([k]) => [k, Number(vals[k])]));
    try {
      await api("/api/admin/edits", {
        method: "POST",
        body: { productId: c.productId, action: "nutrition", value: JSON.stringify({ nutrition, ingredients: ing.trim() || null, imageUrl: c.imageUrl }) },
      });
      await api(`/api/ocr?id=${c.id}`, { method: "DELETE" });
      onDone("저장했어요. [지금 반영]을 누르거나 내일 아침 사이트에 반영돼요.");
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const discard = async () => {
    await api(`/api/ocr?id=${c.id}`, { method: "DELETE" }).catch(() => null);
    onDone("후보를 버렸어요.");
  };

  return (
    <li className="rounded-2xl border border-line p-4">
      <p className="text-[12px] font-bold text-muted">
        {product?.brand} · <span className="font-mono">{c.productId}</span>
      </p>
      <p className="text-[15px] font-bold">{product?.name ?? c.productId}</p>
      <div className="mt-3 grid gap-4 md:grid-cols-[1fr_260px]">
        <CropView url={c.imageUrl} crop={crop} />
        <div>
          <p className="text-[12px] text-muted">이미지를 보고 숫자를 확인·수정해 주세요 (포장 표기 %, 없는 칸은 비워 둠)</p>
          <dl className="mt-2 grid grid-cols-[64px_1fr] items-center gap-x-2 gap-y-1.5">
            {FIELDS.map(([k, label]) => (
              <div key={k} className="contents">
                <dt className="text-[13px] text-muted">{label}</dt>
                <dd className="flex items-center gap-1">
                  <input
                    inputMode="decimal"
                    value={vals[k]}
                    onChange={(e) => setVals({ ...vals, [k]: e.target.value.replace(/[^0-9.]/g, "") })}
                    className={`w-20 rounded-lg bg-surface-2 px-2 py-1.5 text-right text-[14px] tabular outline-none focus:ring-2 focus:ring-brand ${init[k] === undefined && vals[k] ? "ring-1 ring-butter" : ""}`}
                  />
                  <span className="text-xs text-muted">%</span>
                </dd>
              </div>
            ))}
          </dl>
          <p className={`mt-2 text-xs ${sum > 100 ? "font-bold text-low" : "text-muted"}`}>주요 성분 합 {sum.toFixed(1)}%</p>
          <label className="mt-3 block text-[12px] text-muted">
            원재료 (표기 순서 그대로, 없으면 비워 둠)
            <textarea value={ing} onChange={(e) => setIng(e.target.value)} rows={4} className="mt-1 w-full rounded-lg bg-surface-2 p-2 text-[13px] outline-none focus:ring-2 focus:ring-brand" />
          </label>
          {err && <p className="mt-2 text-xs font-bold text-low">{err}</p>}
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={confirm} className="rounded-full bg-brand px-4 py-2 text-sm font-extrabold text-white">
              맞음, 저장
            </button>
            <button type="button" onClick={discard} className="rounded-full bg-surface-2 px-4 py-2 text-sm font-bold">
              틀림, 버림
            </button>
          </div>
          {c.text && (
            <details className="mt-3 text-[11px] text-muted">
              <summary className="cursor-pointer">읽어 낸 글자 보기</summary>
              <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap">{c.text}</pre>
            </details>
          )}
        </div>
      </div>
    </li>
  );
}

/**
 * 관리자: 성분 확인.
 * 1) 성분이 비어 있거나 수분이 없어 비교가 안 되는 상품 → [쿠팡에서 열기]: 확장 프로그램이 상세 이미지의 성분표 글자를 읽는다 (OCR)
 * 2) 읽어 낸 후보를 이미지와 나란히 보고 숫자를 확인·수정한 뒤 [맞음, 저장] → 상품에 반영 (그 전에는 사이트에 나오지 않는다)
 */
export function IngredientsAdmin() {
  const [report, setReport] = useState<Report | null>(null);
  const [cands, setCands] = useState<Candidate[] | null>(null);
  const [edits, setEdits] = useState<Edit[]>([]);
  const [msg, setMsg] = useState("");

  const loadCands = useCallback(() => api<{ items: Candidate[] }>("/api/ocr").then((d) => setCands(d.items)).catch(() => setCands([])), []);
  useEffect(() => {
    loadReport().then(setReport).catch(() => null);
    loadEdits().then(setEdits);
    loadCands();
    // 확장 프로그램이 다 읽으면 관리자 화면에 알려 준다 (창이 다시 활성화될 때도 새로 받는다)
    const onFocus = () => loadCands();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [loadCands]);

  const byId = useMemo(() => new Map((report?.products ?? []).map((p) => [p.id, p])), [report]);
  const applied = report?.issues.appliedLastId ?? 0;
  const pendingNutrition = new Set(edits.filter((e) => e.id > applied && e.action === "nutrition").map((e) => e.productId));
  const candidateIds = new Set((cands ?? []).map((c) => c.productId));
  const todo = (report?.products ?? []).filter((p) => !p.inactive && p.coupangUrl && !p.comparable && !pendingNutrition.has(p.id) && p.category.endsWith("food"));

  const done = (m: string) => {
    setMsg(m);
    loadCands();
    loadEdits().then(setEdits);
  };

  if (!report || !cands) return <p className="py-16 text-center text-sm text-muted">불러오는 중…</p>;

  return (
    <div className="px-5 py-5">
      <h1 className="text-[24px] font-black tracking-tight">성분 확인</h1>
      <p className="mt-1 text-[13px] leading-relaxed text-muted">
        쿠팡 상세페이지의 성분표 이미지를 확장 프로그램이 읽어(OCR) 후보를 만들어요. 글자 읽기는 틀릴 수 있어서, <b className="text-ink">이미지를 보고 [맞음, 저장]을 눌러야만</b> 상품에 반영돼요.
      </p>
      <ApplyNow pending={pendingNutrition.size} />
      {msg && <p className="mt-3 text-sm font-semibold text-brand">{msg}</p>}

      <h2 className="mt-6 text-[17px] font-extrabold">
        확인할 후보 <span className="text-brand">{cands.length}</span>개
      </h2>
      {cands.length === 0 && <p className="mt-2 text-sm text-muted">아래 목록에서 [쿠팡에서 열기]를 누르면 몇 분 뒤 후보가 생겨요.</p>}
      <ul className="mt-3 space-y-4">
        {cands.map((c) => (
          <CandidateCard key={c.id} c={c} product={byId.get(c.productId)} onDone={done} />
        ))}
      </ul>

      <h2 className="mt-8 text-[17px] font-extrabold">
        성분을 읽어야 할 상품 <span className="text-brand">{todo.length}</span>개
      </h2>
      <p className="mt-1 text-[12px] text-muted">성분표가 없거나 수분이 없어 비교가 안 되는 사료예요. 누르면 쿠팡 페이지가 뒤쪽 탭으로 열리고, 확장 프로그램이 상세 이미지를 읽어요 (상품당 몇 분).</p>
      <ul className="mt-2 divide-y divide-line">
        {todo.map((p) => (
          <li key={p.id} className="flex items-center gap-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-bold text-muted">
                {p.brand} · {p.hasIngredients ? "수분 없음" : "성분표 없음"}
                {candidateIds.has(p.id) && <span className="ml-1 text-brand">· 후보 있음</span>}
              </p>
              <p className="truncate text-[14px]">{p.name}</p>
            </div>
            <a href={`${p.coupangUrl}#mnbap=${p.id}&ocr=1&n=${encodeURIComponent(p.name)}`} target="_blank" rel="noopener noreferrer" className="shrink-0 rounded-full bg-[#e52528] px-3.5 py-2 text-[13px] font-extrabold text-white">
              쿠팡에서 열기
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
