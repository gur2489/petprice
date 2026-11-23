"use client";

import { useState } from "react";

type Point = { date: string; price: number };

const RANGES = [
  { key: "1m", label: "1개월", days: 30 },
  { key: "3m", label: "3개월", days: 90 },
  { key: "6m", label: "6개월", days: 180 },
  { key: "1y", label: "1년", days: 365 },
] as const;

const W = 640;
const H = 220;
const PAD = { l: 8, r: 8, t: 20, b: 24 };

function daysBefore(date: string, days: number) {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

const won = (n: number) => `${Math.round(n).toLocaleString("ko-KR")}원`;

export function PriceChart({ points }: { points: Point[] }) {
  const [range, setRange] = useState<(typeof RANGES)[number]["key"]>("3m");
  const last = points[points.length - 1];
  const days = RANGES.find((r) => r.key === range)!.days;
  const since = daysBefore(last.date, days);
  const shown = points.filter((p) => p.date >= since);

  const prices = shown.map((p) => p.price);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const span = max - min || max * 0.1 || 1;
  // 기록이 기간보다 짧으면 첫 기록부터 그려서 그래프가 한쪽에 몰리지 않게 한다
  const t0 = new Date((shown[0]?.date ?? since) + "T00:00:00Z").getTime();
  const t1 = new Date(last.date + "T00:00:00Z").getTime();
  const x = (d: string) =>
    PAD.l + ((new Date(d + "T00:00:00Z").getTime() - t0) / Math.max(t1 - t0, 1)) * (W - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + (1 - (v - (min - span * 0.1)) / (span * 1.2)) * (H - PAD.t - PAD.b);

  // 계단형: 가격은 다음 기록 전까지 유지된 것으로 본다
  let path = "";
  shown.forEach((p, i) => {
    path += i === 0 ? `M${x(p.date)},${y(p.price)}` : `H${x(p.date)}V${y(p.price)}`;
  });

  return (
    <div>
      <div className="flex gap-2 mb-3">
        {RANGES.map((r) => (
          <button
            key={r.key}
            onClick={() => setRange(r.key)}
            className={`rounded-full px-3 py-1 text-sm ${range === r.key ? "bg-ink text-bg font-semibold" : "bg-surface-2 text-muted"}`}
          >
            {r.label}
          </button>
        ))}
      </div>
      {shown.length < 2 ? (
        <div className="h-40 flex items-center justify-center rounded-xl bg-surface-2 text-sm text-muted text-center px-4">
          아직 가격 기록이 {points.length}일치뿐이에요. 매일 기록이 쌓이면 그래프가 그려집니다.
        </div>
      ) : (
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="가격 변동 그래프">
          <line x1={PAD.l} x2={W - PAD.r} y1={y(max)} y2={y(max)} stroke="var(--high)" strokeDasharray="4 4" strokeWidth={1} />
          <text x={W - PAD.r} y={y(max) - 5} textAnchor="end" fontSize={11} fill="var(--high)">
            최고 {won(max)}
          </text>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(min)} y2={y(min)} stroke="var(--low)" strokeDasharray="4 4" strokeWidth={1} />
          <text x={W - PAD.r} y={y(min) + 14} textAnchor="end" fontSize={11} fill="var(--low)">
            최저 {won(min)}
          </text>
          <path d={path} fill="none" stroke="var(--accent)" strokeWidth={2} />
          <circle cx={x(last.date)} cy={y(last.price)} r={4} fill="var(--accent)" />
          <text x={PAD.l} y={H - 6} fontSize={11} fill="var(--muted)">
            {shown[0].date}
          </text>
          <text x={W - PAD.r} y={H - 6} textAnchor="end" fontSize={11} fill="var(--muted)">
            {last.date}
          </text>
        </svg>
      )}
    </div>
  );
}
