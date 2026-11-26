"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { dailyKcal, type Pet } from "@/lib/recommend";
import { petStageName } from "@/lib/lifestage";
import { loadCompareIndex, type CompareRow } from "@/components/CompareBoard";
import { useActivePet } from "@/components/petStore";
import { track } from "@/lib/analytics";

type Row = CompareRow & { cat?: string; kcal: number | null };

const BODY = [
  ["thin", "마른 편"],
  ["ideal", "적당해요"],
  ["chubby", "통통해요"],
] as const;
const ACT = [
  ["low", "적어요"],
  ["normal", "보통"],
  ["high", "많아요"],
] as const;

function Choice<T extends string>({ value, options, onChange }: { value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(([k, label]) => (
        <button
          key={k}
          type="button"
          onClick={() => onChange(k)}
          aria-pressed={value === k}
          className={`rounded-full px-4 py-2 text-sm font-bold ${value === k ? "bg-brand text-white" : "bg-surface-2 text-ink"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-line py-5 last:border-0">
      <p className="text-[15px] font-extrabold">{label}</p>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
      <div className="mt-2.5">{children}</div>
    </div>
  );
}

const base: Pet = {
  id: "calc",
  name: "",
  species: "dog",
  years: 3,
  months: 0,
  weight: null,
  size: "small",
  body: "ideal",
  activity: "normal",
  neutered: true,
  avoid: [],
  concerns: [],
};

/** 하루 급여량 계산기: 몸무게·나이·체형으로 하루 열량을 구하고, 사료 칼로리로 그램 수를 계산한다 */
export function FeedingClient() {
  const saved = useActivePet();
  const [p, setP] = useState<Pet>(base);
  const [weightText, setWeightText] = useState("");
  const [rows, setRows] = useState<Record<string, Row> | null>(null);
  const [foodId, setFoodId] = useState<string>("");
  const [manualKcal, setManualKcal] = useState("3600");
  const [meals, setMeals] = useState(2);

  useEffect(() => {
    loadCompareIndex().then((r) => setRows(r as Record<string, Row>));
  }, []);

  const set = <K extends keyof Pet>(k: K, v: Pet[K]) => setP((x) => ({ ...x, [k]: v }));
  const kcal = dailyKcal(p);
  const foods = useMemo(
    () =>
      Object.entries(rows ?? {})
        .filter(([, r]) => r.kcal && r.cat === `${p.species}-food`)
        .sort((a, b) => (a[1].brand ?? "").localeCompare(b[1].brand ?? "")),
    [rows, p.species],
  );
  const food = foodId ? rows?.[foodId] : null;
  const foodKcal = food?.kcal ?? (Number(manualKcal) > 500 ? Number(manualKcal) : null);
  const grams = kcal && foodKcal ? Math.round((kcal / foodKcal) * 1000) : null;

  const loadSaved = () => {
    if (!saved) return;
    setP({ ...saved });
    setWeightText(saved.weight ? String(saved.weight) : "");
    track("feeding_calc", { from: "my_pet", species: saved.species });
  };

  return (
    <div>
      {saved && (
        <button type="button" onClick={loadSaved} className="mb-2 w-full rounded-2xl bg-lilac-soft px-4 py-3 text-left text-sm">
          <b className="text-lilac">{saved.name}</b> 마이펫 정보로 채우기 ›
        </button>
      )}

      <Field label="어떤 아이인가요?">
        <Choice
          value={p.species}
          options={[
            ["dog", "강아지"],
            ["cat", "고양이"],
          ]}
          onChange={(v) => {
            set("species", v);
            setFoodId("");
          }}
        />
      </Field>

      <Field label="몸무게" hint="지금 몸무게를 넣어 주세요">
        <div className="flex items-center gap-2">
          <input
            type="number"
            inputMode="decimal"
            min={0.3}
            max={90}
            step={0.1}
            value={weightText}
            onChange={(e) => {
              setWeightText(e.target.value);
              const v = parseFloat(e.target.value);
              set("weight", v > 0 && v < 100 ? v : null);
            }}
            placeholder="예: 4.5"
            className="w-28 rounded-2xl bg-surface-2 px-4 py-3 outline-none focus:ring-2 focus:ring-brand"
          />
          kg
        </div>
      </Field>

      <Field label="나이">
        <div className="flex items-center gap-2 text-[15px]">
          <select value={p.years} onChange={(e) => set("years", +e.target.value)} className="rounded-xl bg-surface-2 py-2.5 pl-3 pr-9">
            {Array.from({ length: 26 }, (_, i) => (
              <option key={i} value={i}>
                {i}
              </option>
            ))}
          </select>
          살
          <select value={p.months} onChange={(e) => set("months", +e.target.value)} className="rounded-xl bg-surface-2 py-2.5 pl-3 pr-9">
            {Array.from({ length: 12 }, (_, i) => (
              <option key={i} value={i}>
                {i}
              </option>
            ))}
          </select>
          개월
          <span className="ml-1 rounded-full bg-lilac-soft px-2.5 py-1 text-xs font-bold text-lilac">{petStageName(p.species, p.years * 12 + p.months)}</span>
        </div>
      </Field>

      <Field label="중성화">
        <Choice
          value={p.neutered ? "y" : "n"}
          options={[
            ["y", "했어요"],
            ["n", "안 했어요"],
          ]}
          onChange={(v) => set("neutered", v === "y")}
        />
      </Field>

      <Field label="체형">
        <Choice value={p.body} options={BODY} onChange={(v) => set("body", v)} />
      </Field>

      <Field label="활동량">
        <Choice value={p.activity} options={ACT} onChange={(v) => set("activity", v)} />
      </Field>

      <Field label="먹이는 사료" hint="사료를 고르면 그 사료의 칼로리로 계산해요. 목록에 없으면 포장지의 kcal/kg 를 넣어 주세요.">
        <select
          value={foodId}
          onChange={(e) => {
            setFoodId(e.target.value);
            if (e.target.value) track("feeding_calc", { from: "food_pick", product_id: e.target.value });
          }}
          className="w-full rounded-xl bg-surface-2 py-3 pl-3 pr-9 text-[15px]"
        >
          <option value="">직접 입력</option>
          {foods.map(([id, r]) => (
            <option key={id} value={id}>
              {r.brand ? `${r.brand} · ` : ""}
              {r.name} ({r.kcal!.toLocaleString("ko-KR")}kcal/kg{r.kcalCalc ? ", 계산값" : ""})
            </option>
          ))}
        </select>
        {!foodId && (
          <div className="mt-2 flex items-center gap-2 text-[15px]">
            <input
              type="number"
              inputMode="numeric"
              value={manualKcal}
              onChange={(e) => setManualKcal(e.target.value)}
              className="w-28 rounded-2xl bg-surface-2 px-4 py-3 outline-none focus:ring-2 focus:ring-brand"
            />
            kcal/kg <span className="text-xs text-muted">(건사료는 보통 3,300~4,200)</span>
          </div>
        )}
      </Field>

      {/* 결과 */}
      <section className="mt-2 rounded-3xl bg-brand-soft p-5" aria-live="polite">
        {kcal && grams ? (
          <>
            <p className="text-[13px] font-bold text-brand">하루 급여량</p>
            <p className="mt-1 text-[40px] leading-none font-black tabular">
              {grams.toLocaleString("ko-KR")}
              <span className="ml-1 text-xl">g</span>
            </p>
            <p className="mt-2 text-sm text-ink/80">
              하루 필요 열량 약 <b className="tabular">{kcal.toLocaleString("ko-KR")}kcal</b> · 사료 {foodKcal!.toLocaleString("ko-KR")}kcal/kg 기준
            </p>
            <div className="mt-4 flex items-center gap-2">
              <span className="text-sm font-bold">하루</span>
              {[2, 3, 4].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setMeals(n)}
                  aria-pressed={meals === n}
                  className={`rounded-full px-3 py-1.5 text-sm font-bold ${meals === n ? "bg-ink text-bg" : "bg-chip"}`}
                >
                  {n}번
                </button>
              ))}
              <span className="ml-auto text-sm">
                한 번에 <b className="text-[17px] tabular">{Math.round(grams / meals)}g</b>
              </span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted">
              ±10% 안에서 시작해 2~3주마다 몸무게를 보고 조절하세요. 간식을 준다면 하루 열량의 10% 안에서 주고 그만큼 사료를 줄여요.
            </p>
            {food && (
              <a href={food.link} target="_blank" rel="sponsored nofollow noopener" className="mt-4 flex h-11 items-center justify-center rounded-2xl bg-[#e52528] text-[15px] font-extrabold text-white">
                이 사료 쿠팡에서 보기
              </a>
            )}
          </>
        ) : (
          <p className="text-center text-sm text-muted">
            {p.weight ? "사료 칼로리를 넣어 주세요" : "몸무게를 넣으면 하루에 몇 g 줄지 바로 계산해요"}
          </p>
        )}
      </section>

      <p className="mt-4 text-center text-sm">
        <Link href="/my-pet/" className="font-bold text-lilac">
          마이펫에 등록하면 사료마다 급여량을 자동으로 보여 드려요 ›
        </Link>
      </p>
    </div>
  );
}
