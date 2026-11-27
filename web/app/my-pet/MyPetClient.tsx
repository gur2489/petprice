"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ALLERGENS, ALLERGEN_LABEL } from "@/lib/allergens";
import { petStageName } from "@/lib/lifestage";
import { CONCERN_LABEL, LEVEL_LABEL, dailyKcal, recommend, type Concern, type Pet, type RecRow } from "@/lib/recommend";
import { loadCompareIndex } from "@/components/CompareBoard";
import { CompareToggle } from "@/components/CompareButton";
import { removePet, savePet, selectPet, useActivePet, usePets } from "@/components/petStore";
import { loginHref, useMe } from "@/lib/community";
import { PawIcon } from "@/components/Icons";
import { CatFace, DogFace } from "@/components/CuteIcons";
import { track } from "@/lib/analytics";
import { ProductImg } from "@/components/ProductImg";

const SIZE_LABEL = { small: "소형견 (~10kg)", medium: "중형견 (10~25kg)", large: "대형견 (25kg~)" } as const;
const BODY_LABEL = { thin: "마른 편", ideal: "적당해요", chubby: "통통해요" } as const;
const ACT_LABEL = { low: "적어요", normal: "보통이에요", high: "많아요" } as const;
const LEVEL_TONE = { good: "bg-mint-soft text-mint", ok: "bg-butter-soft text-butter", meh: "bg-surface-2 text-muted" } as const;

function newPet(): Pet {
  return {
    id: typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now()),
    name: "",
    species: "dog",
    years: 2,
    months: 0,
    weight: null,
    size: "small",
    body: "ideal",
    activity: "normal",
    neutered: true,
    avoid: [],
    concerns: [],
  };
}

const ageText = (p: Pet) => (p.years ? `${p.years}살${p.months ? ` ${p.months}개월` : ""}` : `${p.months}개월`);
const stageOf = (p: Pet) => petStageName(p.species, p.years * 12 + p.months);

/** 하나만 고르는 칩 */
function Choice<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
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
    <div className="py-4">
      <p className="text-[15px] font-extrabold">{label}</p>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
      <div className="mt-2.5">{children}</div>
    </div>
  );
}

function PetForm({ initial, onDone, canCancel }: { initial: Pet; onDone: () => void; canCancel: boolean }) {
  const [p, setP] = useState<Pet>(initial);
  const [tried, setTried] = useState(false);
  const set = <K extends keyof Pet>(k: K, v: Pet[K]) => setP((x) => ({ ...x, [k]: v }));
  const toggle = <T extends string>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const valid = p.name.trim().length > 0;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) {
          setTried(true);
          document.getElementById("pet-name")?.focus();
          window.scrollTo({ top: 0, behavior: "smooth" });
          return;
        }
        savePet({ ...p, name: p.name.trim() });
        // 이름 같은 개인 정보는 보내지 않고 종류·고민 개수만
        track("pet_save", { species: p.species, avoid_count: p.avoid.length, concern_count: p.concerns.length });
        onDone();
        window.scrollTo({ top: 0 });
      }}
      className="divide-y divide-line"
    >
      <Field label="이름">
        <input
          id="pet-name"
          value={p.name}
          onChange={(e) => set("name", e.target.value.slice(0, 12))}
          placeholder="예: 코코"
          className={`w-full rounded-2xl bg-surface-2 px-4 py-3 text-[15px] outline-none focus:ring-2 focus:ring-brand ${tried && !valid ? "ring-2 ring-low" : ""}`}
        />
        {tried && !valid && <p className="mt-1.5 text-[13px] font-semibold text-low">이름을 입력해 주세요</p>}
      </Field>
      <Field label="어떤 아이인가요?">
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ["dog", "강아지", <DogFace key="d" className="h-14 w-14" />],
              ["cat", "고양이", <CatFace key="c" className="h-14 w-14" />],
            ] as const
          ).map(([k, label, icon]) => (
            <button
              key={k}
              type="button"
              onClick={() => set("species", k)}
              aria-pressed={p.species === k}
              className={`flex flex-col items-center gap-1 rounded-2xl py-4 font-extrabold ${p.species === k ? "bg-brand-soft text-brand ring-2 ring-brand" : "bg-surface-2 text-muted"}`}
            >
              {icon}
              {label}
            </button>
          ))}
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
          <span className="ml-auto rounded-full bg-lilac-soft px-3 py-1 text-xs font-bold text-lilac">{stageOf(p)}</span>
        </div>
      </Field>
      <Field label="몸무게" hint="하루 급여량 계산에 써요">
        <div className="flex items-center gap-2 text-[15px]">
          <input
            type="number"
            inputMode="decimal"
            step="0.1"
            min="0"
            value={p.weight ?? ""}
            onChange={(e) => {
              const w = e.target.value === "" ? null : Math.max(0, +e.target.value);
              setP((x) => ({ ...x, weight: w, size: x.species === "dog" && w ? (w < 10 ? "small" : w < 25 ? "medium" : "large") : x.size }));
            }}
            placeholder="예: 4.5"
            className="w-28 rounded-xl bg-surface-2 px-3 py-2.5 outline-none focus:ring-2 focus:ring-brand"
          />
          kg
        </div>
      </Field>
      {p.species === "dog" && (
        <Field label="크기" hint="다 컸을 때 기준이에요. 퍼피라면 예상 크기를 골라 주세요">
          <Choice value={p.size} options={Object.entries(SIZE_LABEL) as [Pet["size"], string][]} onChange={(v) => set("size", v)} />
        </Field>
      )}
      <Field label="체형">
        <Choice value={p.body} options={Object.entries(BODY_LABEL) as [Pet["body"], string][]} onChange={(v) => set("body", v)} />
      </Field>
      <Field label="활동량">
        <Choice value={p.activity} options={Object.entries(ACT_LABEL) as [Pet["activity"], string][]} onChange={(v) => set("activity", v)} />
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
      <Field label="피해야 할 원료" hint="알레르기가 있거나 먹이지 않는 원료를 골라 주세요 (여러 개)">
        <div className="flex flex-wrap gap-2">
          {ALLERGENS.map((a) => {
            const on = p.avoid.includes(a.key);
            return (
              <button
                key={a.key}
                type="button"
                onClick={() => set("avoid", toggle(p.avoid, a.key))}
                aria-pressed={on}
                className={`rounded-full px-3.5 py-2 text-sm font-bold ${on ? "bg-ink text-bg line-through decoration-2" : "bg-surface-2"}`}
              >
                {a.label}
              </button>
            );
          })}
        </div>
      </Field>
      <Field label="건강 고민" hint="여러 개 고를 수 있어요">
        <div className="flex flex-wrap gap-2">
          {(Object.entries(CONCERN_LABEL) as [Concern, string][]).map(([k, label]) => {
            const on = p.concerns.includes(k);
            return (
              <button
                key={k}
                type="button"
                onClick={() => set("concerns", toggle(p.concerns, k))}
                aria-pressed={on}
                className={`rounded-full px-3.5 py-2 text-sm font-bold ${on ? "bg-mint text-white" : "bg-surface-2"}`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </Field>
      <div className="flex gap-2 pt-5">
        <button type="submit" className="flex-1 rounded-2xl bg-brand py-4 text-[16px] font-extrabold text-white">
          저장하고 맞춤 사료 보기
        </button>
        {canCancel && (
          <button type="button" onClick={onDone} className="rounded-2xl border border-line px-5 font-bold">
            취소
          </button>
        )}
      </div>
      <p className="pt-3 text-xs text-muted">입력한 정보는 이 브라우저에만 저장되고 서버로 보내지 않아요.</p>
    </form>
  );
}

function Recommendations({ pet }: { pet: Pet }) {
  const [index, setIndex] = useState<Record<string, RecRow> | null>(null);
  useEffect(() => {
    loadCompareIndex().then((x) => setIndex(x as unknown as Record<string, RecRow>));
  }, []);
  if (!index) return <p className="py-10 text-center text-sm text-muted">사료를 고르는 중…</p>;

  const { fits, excluded } = recommend(pet, index);
  const count = (w: string) => excluded.filter((e) => e.why === w).length;
  const kcal = dailyKcal(pet);

  return (
    <section>
      <h2 className="text-[19px] font-extrabold tracking-tight">
        <span className="text-brand">{pet.name}</span>에게 맞는 사료
      </h2>
      <p className="mt-0.5 text-[13px] text-muted">성분표로 판단한 참고 순위예요{kcal ? ` · 하루 필요 열량 약 ${kcal}kcal` : ""}</p>
      {(count("allergy") > 0 || count("unknown") > 0 || count("stage") > 0) && (
        <p className="mt-2 rounded-xl bg-surface-2 px-3 py-2 text-xs text-muted">
          {[
            count("allergy") && `피할 원료가 든 사료 ${count("allergy")}개`,
            count("unknown") && `원료 정보가 없는 ${count("unknown")}개`,
            count("stage") && `나이에 맞지 않는 ${count("stage")}개`,
          ]
            .filter(Boolean)
            .join(", ")}
          는 뺐어요.
        </p>
      )}

      {fits.length ? (
        <ul className="mt-2 divide-y divide-line">
          {fits.slice(0, 10).map((f, i) => (
            <li key={f.id} className="relative flex gap-3.5 py-4">
              <Link href={`/p/${f.id}/`} className="relative w-[96px] shrink-0 self-start overflow-hidden rounded-2xl bg-surface-2">
                <ProductImg src={f.row.image} size="sm" className="aspect-square w-full mix-blend-multiply dark:mix-blend-normal" />
                <span className="absolute left-0 top-0 rounded-br-2xl bg-brand px-2 py-0.5 text-xs font-black text-white">{i + 1}</span>
              </Link>
              <div className="min-w-0 flex-1">
                <Link href={`/p/${f.id}/`} className="block pr-10">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-black ${LEVEL_TONE[f.level]}`}>{LEVEL_LABEL[f.level]}</span>
                  <p className="mt-1 text-[13px] font-extrabold">{f.row.brand}</p>
                  <p className="line-clamp-2 text-[14px] leading-snug text-ink/80">{f.row.name}</p>
                </Link>
                <ul className="mt-1.5 space-y-0.5 text-[13px]">
                  {f.reasons.slice(0, 3).map((x) => (
                    <li key={x} className="flex gap-1.5">
                      <span className="text-mint">✓</span>
                      {x}
                    </li>
                  ))}
                  {f.cautions.slice(0, 2).map((x) => (
                    <li key={x} className="flex gap-1.5 text-muted">
                      <span className="text-butter">!</span>
                      {x}
                    </li>
                  ))}
                </ul>
                {f.grams && (
                  <p className="mt-1.5 text-[13px]">
                    하루 약 <b>{f.grams}g</b> <span className="text-muted">(포장 급여량을 먼저 확인하세요)</span>
                  </p>
                )}
              </div>
              {Object.keys(f.row.dm).length > 0 && <CompareToggle id={f.id} size="icon" className="absolute right-0 top-4" />}
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-3 rounded-2xl bg-surface-2 p-6 text-center text-sm text-muted">
          조건에 맞는 {pet.species === "dog" ? "강아지" : "고양이"} 사료가 아직 없어요.
          <br />
          쿠팡 상품이 더 연결되면 여기에 바로 나타나요.
        </div>
      )}
      <p className="mt-4 text-xs leading-relaxed text-muted">
        의학적 진단이 아니에요. 질병이 있거나 처방식을 먹는 아이는 꼭 수의사와 상담하세요. 급여량은 사료마다 달라서 포장의 급여 표를 먼저 따라 주세요.
      </p>
    </section>
  );
}

/** 마이펫은 카카오 로그인한 사람만 쓸 수 있다 (2026-11-27 결정) */
export function MyPetClient() {
  const { me, loaded } = useMe();
  if (!loaded) return <p className="px-5 py-16 text-center text-sm text-muted">확인하는 중…</p>;
  if (!me)
    return (
      <div className="px-5 py-6">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand">
            <PawIcon className="h-7 w-7" />
          </span>
          <div>
            <h1 className="text-[24px] font-black tracking-tight">마이펫</h1>
            <p className="text-[13px] text-muted">우리 아이 정보로 맞는 사료를 골라 드려요</p>
          </div>
        </div>
        <div className="mt-6 rounded-3xl bg-surface-2 p-5 text-center">
          <p className="text-[16px] font-extrabold">마이펫은 로그인하고 쓸 수 있어요</p>
          <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
            아이의 나이·몸무게·알레르기를 등록하면 맞는 사료와 하루 급여량, 1일 섭취 성분을 계산해 드려요. 등록한 정보는 이 기기에만 저장돼요.
          </p>
          <a href={loginHref("/my-pet/")} className="mt-4 inline-block rounded-full bg-[#FEE500] px-5 py-2.5 text-[15px] font-bold text-black/85">
            카카오로 로그인
          </a>
        </div>
      </div>
    );
  return <MyPetMain />;
}

function MyPetMain() {
  const { pets } = usePets();
  const pet = useActivePet();
  const [editing, setEditing] = useState<Pet | null>(null);
  const [draft] = useState(newPet);
  // 첫 방문(등록된 아이 없음)이면 바로 입력 폼
  const form = editing ?? (pets.length === 0 ? draft : null);

  return (
    <div className="px-5 py-6">
      <div className="flex items-center gap-3">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand">
          <PawIcon className="h-7 w-7" />
        </span>
        <div>
          <h1 className="text-[24px] font-black tracking-tight">마이펫</h1>
          <p className="text-[13px] text-muted">우리 아이 정보로 맞는 사료를 골라 드려요</p>
        </div>
      </div>


      {pets.length > 0 && !form && (
        <div className="-mx-5 mt-5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none]">
          {pets.map((x) => (
            <button
              key={x.id}
              onClick={() => selectPet(x.id)}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold ${x.id === pet?.id ? "bg-ink text-bg" : "bg-surface-2"}`}
            >
              {x.name}
            </button>
          ))}
          <button onClick={() => setEditing(newPet())} className="shrink-0 rounded-full border border-dashed border-line px-4 py-2 text-sm font-bold text-muted">
            + 아이 추가
          </button>
        </div>
      )}

      {form ? (
        <div className="mt-4">
          <PetForm key={form.id} initial={form} onDone={() => setEditing(null)} canCancel={pets.length > 0} />
        </div>
      ) : (
        pet && (
          <>
            <div className="mt-4 rounded-3xl bg-lilac-soft p-5">
              <div className="flex items-start gap-3">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-chip text-lilac">
                  {pet.species === "dog" ? <DogFace className="h-12 w-12" /> : <CatFace className="h-12 w-12" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xl font-black">{pet.name}</p>
                  <p className="text-[13px] text-ink/70">
                    {[pet.species === "dog" ? "강아지" : "고양이", ageText(pet), pet.weight ? `${pet.weight}kg` : null, pet.species === "dog" ? SIZE_LABEL[pet.size].split(" ")[0] : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <button onClick={() => setEditing(pet)} className="rounded-full bg-chip px-3 py-1.5 text-xs font-bold">
                  수정
                </button>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5 text-xs font-bold">
                <span className="rounded-full bg-chip px-2.5 py-1 text-lilac">{stageOf(pet)}</span>
                <span className="rounded-full bg-chip px-2.5 py-1">{BODY_LABEL[pet.body]}</span>
                <span className="rounded-full bg-chip px-2.5 py-1">활동량 {ACT_LABEL[pet.activity]}</span>
                {pet.avoid.map((a) => (
                  <span key={a} className="rounded-full bg-chip px-2.5 py-1 text-low line-through">
                    {ALLERGEN_LABEL[a]}
                  </span>
                ))}
                {pet.concerns.map((c) => (
                  <span key={c} className="rounded-full bg-chip px-2.5 py-1 text-mint">
                    {CONCERN_LABEL[c]}
                  </span>
                ))}
              </div>
              <button
                onClick={() => confirm(`${pet.name} 정보를 지울까요?`) && removePet(pet.id)}
                className="mt-3 text-xs font-semibold text-muted underline"
              >
                이 아이 정보 지우기
              </button>
            </div>
            <div className="mt-8">
              <Recommendations pet={pet} />
            </div>
          </>
        )
      )}
    </div>
  );
}
