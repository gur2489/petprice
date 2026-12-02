"use client";

import { useEffect, useRef, useState } from "react";

type Point = { date: string; price: number; blip?: boolean; before?: boolean };

const RANGES = [
  { key: "1m", label: "1개월", days: 30 },
  { key: "3m", label: "3개월", days: 90 },
  { key: "6m", label: "6개월", days: 180 },
  { key: "1y", label: "1년", days: 365 },
] as const;

// 그래프는 화면의 실제 폭(px)으로 그린다. 예전처럼 640 폭으로 그려 줄이면 휴대폰에서 글자가 6px 정도로 작아진다
const FONT = 12;
const PAD = { l: 8, r: 9, t: 26, b: 26 }; // 오른쪽은 최근 가격 점(반지름 5 + 테두리 2)이 잘리지 않게

function daysBefore(date: string, days: number) {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

const won = (n: number) => `${Math.round(n).toLocaleString("ko-KR")}원`;
/** "11.28" (축 글자는 짧게) */
const md = (d: string) => `${Number(d.slice(5, 7))}.${Number(d.slice(8, 10))}`;
/** "11월 28일" */
const koDay = (d: string) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`;

export function PriceChart({ points }: { points: Point[] }) {
  const [range, setRange] = useState<(typeof RANGES)[number]["key"]>("3m");
  const [active, setActive] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(340);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const last = points[points.length - 1];
  const days = RANGES.find((r) => r.key === range)!.days;
  const since = daysBefore(last.date, days);
  const shown = points.filter((p) => p.date >= since);
  const H = W < 480 ? 190 : 230;

  // 세로 범위는 보이는 점 전부로 잡고, 최고·최저 선은 판매 조건을 바꾼 뒤의 '하루만 튄 값이 아닌' 가격으로 긋는다
  // (튄 값·바꾸기 전 값으로 최고·최저를 그으면 지금 가격이 저점·고점처럼 보인다. 2026-12-02)
  const prices = shown.map((p) => p.price);
  const lo = Math.min(...prices);
  const hi = Math.max(...prices);
  const basis = shown.filter((p) => !p.blip && !p.before).map((p) => p.price);
  const ref = basis.length ? basis : prices;
  const min = Math.min(...ref);
  const max = Math.max(...ref);
  const span = hi - lo || hi * 0.1 || 1;
  // 기록이 기간보다 짧으면 첫 기록부터 그려서 그래프가 한쪽에 몰리지 않게 한다
  const t0 = new Date((shown[0]?.date ?? since) + "T00:00:00Z").getTime();
  const t1 = new Date(last.date + "T00:00:00Z").getTime();
  const x = (d: string) => PAD.l + ((new Date(d + "T00:00:00Z").getTime() - t0) / Math.max(t1 - t0, 1)) * (W - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + (1 - (v - (lo - span * 0.15)) / (span * 1.3)) * (H - PAD.t - PAD.b);

  // 계단형: 가격은 다음 기록 전까지 유지된 것으로 본다. 판매 조건을 바꾸기 전 부분은 흐린 선으로 따로 그린다
  const firstAfter = shown.findIndex((p) => !p.before);
  const changeAt = firstAfter > 0 ? shown[firstAfter].date : null;
  const stepPath = (pts: Point[]) => pts.map((p, i) => (i === 0 ? `M${x(p.date)},${y(p.price)}` : `H${x(p.date)}V${y(p.price)}`)).join("");
  const beforePath = changeAt ? stepPath(shown.slice(0, firstAfter + 1)) : "";
  const path = stepPath(firstAfter < 0 ? shown : shown.slice(Math.max(firstAfter, 0)));
  const blips = shown.filter((p) => p.blip);

  // 누르거나 손가락으로 훑으면 그날 가격을 보여 준다 (그래프 전체가 누르는 영역)
  const pick = (clientX: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    const px = clientX - r.left;
    let best = 0;
    shown.forEach((p, i) => {
      if (Math.abs(x(p.date) - px) < Math.abs(x(shown[best].date) - px)) best = i;
    });
    setActive(best);
  };
  const cur = active !== null && shown[active] ? shown[active] : null;
  // 말풍선이 그래프 밖으로 나가지 않게 (설명이 붙으면 더 넓다)
  const half = cur?.blip || cur?.before ? 125 : 70;
  const tipLeft = cur ? Math.min(Math.max(x(cur.date), half), W - half) : 0;

  return (
    <div>
      <div className="mb-3 flex gap-2">
        {RANGES.map((r) => (
          <button
            key={r.key}
            type="button"
            onClick={() => {
              setRange(r.key);
              setActive(null);
            }}
            className={`min-h-9 rounded-full px-3.5 py-1.5 text-sm ${range === r.key ? "bg-ink text-bg font-semibold" : "bg-surface-2 text-muted"}`}
          >
            {r.label}
          </button>
        ))}
      </div>
      <div ref={box} className="relative w-full">
        {shown.length < 2 ? (
          <div className="flex h-40 items-center justify-center rounded-xl bg-surface-2 px-4 text-center text-sm text-muted">
            아직 가격 기록이 {points.length}일치뿐이에요. 매일 기록이 쌓이면 그래프가 그려집니다.
          </div>
        ) : (
          <>
            <svg
              width={W}
              height={H}
              viewBox={`0 0 ${W} ${H}`}
              className="block touch-pan-y select-none"
              role="img"
              aria-label={`가격 변동 그래프: 최고 ${won(max)}, 최저 ${won(min)}, 최근 ${won(last.price)}`}
              onPointerDown={(e) => pick(e.clientX)}
              onPointerMove={(e) => (e.pointerType === "mouse" || e.buttons) && pick(e.clientX)}
              onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
            >
              {/* 최고·최저 기준선: 선은 색, 글자는 본문 색 (작은 화면에서도 읽히게) */}
              <line x1={PAD.l} x2={W - PAD.r} y1={y(max)} y2={y(max)} stroke="var(--high)" strokeDasharray="4 4" strokeWidth={1} />
              <text x={W - PAD.r} y={y(max) - 7} textAnchor="end" fontSize={FONT} fill="var(--text)">
                <tspan fill="var(--muted)">최고 </tspan>
                <tspan fontWeight={700}>{won(max)}</tspan>
              </text>
              <line x1={PAD.l} x2={W - PAD.r} y1={y(min)} y2={y(min)} stroke="var(--low)" strokeDasharray="4 4" strokeWidth={1} />
              <text x={W - PAD.r} y={y(min) + FONT + 5} textAnchor="end" fontSize={FONT} fill="var(--text)">
                <tspan fill="var(--muted)">최저 </tspan>
                <tspan fontWeight={700}>{won(min)}</tspan>
              </text>
              {changeAt && (
                <>
                  <line x1={x(changeAt)} x2={x(changeAt)} y1={PAD.t - 6} y2={H - PAD.b} stroke="var(--muted)" strokeDasharray="2 3" strokeWidth={1} />
                  <text
                    x={x(changeAt) + (x(changeAt) > W / 2 ? -4 : 4)}
                    y={H - PAD.b - 5}
                    textAnchor={x(changeAt) > W / 2 ? "end" : "start"}
                    fontSize={11}
                    fill="var(--muted)"
                  >
                    판매 조건 변경
                  </text>
                  <path d={beforePath} fill="none" stroke="var(--muted)" strokeOpacity={0.6} strokeWidth={2} strokeLinejoin="round" />
                </>
              )}
              <path d={path} fill="none" stroke="var(--brand)" strokeWidth={2} strokeLinejoin="round" />
              {/* 하루만 튄 가격: 빈 점 */}
              {blips.map((p) => (
                <circle key={p.date} cx={x(p.date)} cy={y(p.price)} r={4} fill="var(--surface)" stroke="var(--brand)" strokeWidth={2} />
              ))}
              {cur ? (
                <>
                  <line x1={x(cur.date)} x2={x(cur.date)} y1={PAD.t - 6} y2={H - PAD.b} stroke="var(--muted)" strokeWidth={1} />
                  <circle cx={x(cur.date)} cy={y(cur.price)} r={5} fill="var(--brand)" stroke="var(--surface)" strokeWidth={2} />
                </>
              ) : (
                <circle cx={x(last.date)} cy={y(last.price)} r={5} fill="var(--brand)" stroke="var(--surface)" strokeWidth={2} />
              )}
              <text x={PAD.l} y={H - 7} fontSize={FONT} fill="var(--muted)">
                {md(shown[0].date)}
              </text>
              <text x={W - PAD.r} y={H - 7} textAnchor="end" fontSize={FONT} fill="var(--muted)">
                {md(last.date)}
              </text>
            </svg>
            {cur && (
              <div
                className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-lg bg-ink px-2.5 py-1 text-[13px] leading-tight whitespace-nowrap text-bg shadow"
                style={{ left: tipLeft }}
              >
                {koDay(cur.date)} · <b className="tabular">{won(cur.price)}</b>
                {cur.blip ? " · 하루만 있었던 가격" : cur.before ? " · 판매 조건 바꾸기 전" : ""}
              </div>
            )}
            <p className="mt-1 text-[12px] leading-snug text-muted">
              그래프를 누르면 그날 가격이 보여요.
              {blips.length > 0 && " 빈 점은 하루만 있었던 가격이에요."}
              {changeAt && " 흐린 선은 판매자·옵션을 바꾸기 전 가격이라 최저·최고에서 뺐어요."}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
