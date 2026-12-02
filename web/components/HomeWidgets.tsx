"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSpecies } from "@/lib/species-pref";

/** 배너 슬라이드: 손가락으로 넘기고, PC는 화살표, 5초마다 자동으로 넘어간다 */
export function Carousel({ slides }: { slides: React.ReactNode[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  const paused = useRef(false);
  const n = slides.length;

  const go = useCallback((k: number) => {
    const el = ref.current;
    if (el) el.scrollTo({ left: ((k + n) % n) * el.clientWidth, behavior: "smooth" });
  }, [n]);

  useEffect(() => {
    const t = setInterval(() => {
      if (!paused.current && !document.hidden) go(i + 1);
    }, 5000);
    return () => clearInterval(t);
  }, [i, go]);

  return (
    <div className="relative" onMouseEnter={() => (paused.current = true)} onMouseLeave={() => (paused.current = false)} onTouchStart={() => (paused.current = true)}>
      <div
        ref={ref}
        onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="flex snap-x snap-mandatory overflow-x-auto rounded-3xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {slides.map((s, k) => (
          <div key={k} className="w-full shrink-0 snap-start" aria-hidden={k !== i}>
            {s}
          </div>
        ))}
      </div>
      <span className="pointer-events-none absolute right-4 top-4 z-10 rounded-full bg-black/25 px-2.5 py-0.5 text-xs font-bold text-white tabular">
        {i + 1} / {n}
      </span>
      <div className="absolute bottom-4 right-4 z-10 hidden gap-1.5 sm:flex">
        {(["‹", "›"] as const).map((c, k) => (
          <button
            key={c}
            type="button"
            onClick={(e) => {
              // 슬라이드(링크) 위에 떠 있으므로 링크 이동이 일어나지 않게 막는다
              e.preventDefault();
              e.stopPropagation();
              go(i + (k ? 1 : -1));
            }}
            aria-label={k ? "다음 배너" : "이전 배너"}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-chip/80 text-lg font-bold text-ink shadow hover:bg-chip"
          >
            {c}
          </button>
        ))}
      </div>
    </div>
  );
}

/** href 가 null 이면 아직 준비 중인 칸 (누를 수 없고 흐리게) */
export type MenuItem = { href: string | null; label: string; sub?: string; icon: React.ReactNode; tone: string };

/** 강아지/고양이 탭 + 둥근 아이콘 메뉴. 상품이 없는 동물은 안내 카드를 보여 준다. */
/** 홈 강아지/고양이 메뉴. tabs[0] 강아지, tabs[1] 고양이. 고른 동물은 기억해 두어 뒤로 오거나 다시 와도 그대로다 */
export function SpeciesMenu({ tabs }: { tabs: { label: string; face?: React.ReactNode; items: MenuItem[]; empty?: React.ReactNode }[] }) {
  const [species, setSpecies] = useSpecies();
  const k = species === "cat" && tabs.length > 1 ? 1 : 0;
  const setK = (j: number) => setSpecies(j === 1 ? "cat" : "dog");
  const tab = tabs[k];
  return (
    <div>
      <div className="flex justify-center gap-2" role="tablist">
        {tabs.map((t, j) => (
          <button
            key={t.label}
            role="tab"
            aria-selected={j === k}
            onClick={() => setK(j)}
            className={`flex items-center gap-1.5 rounded-full py-1.5 pl-2 pr-4 text-[15px] font-bold transition ${j === k ? "bg-brand text-white shadow-[0_4px_12px_rgba(255,107,61,0.3)]" : "bg-surface-2 text-muted"}`}
          >
            {t.face && <span className="flex h-8 w-8 items-center justify-center rounded-full bg-chip">{t.face}</span>}
            {t.label}
          </button>
        ))}
      </div>
      {tab.empty ?? (
        <ul className="mt-4 grid grid-cols-4 gap-2">
          {tab.items.map((it) => (
            <li key={it.label}>
              {it.href ? (
                <Link
                  href={it.href}
                  className={`group relative flex h-[92px] flex-col items-center justify-center gap-1 rounded-2xl text-center transition hover:-translate-y-0.5 sm:h-[104px] ${it.tone}`}
                >
                  <span className="transition group-hover:scale-110">{it.icon}</span>
                  <span className="text-[13px] font-extrabold">{it.label}</span>
                  {it.sub && (
                    <span className="absolute right-1.5 top-1.5 rounded-full bg-chip/90 px-1.5 py-px text-[10px] font-bold text-muted">{it.sub}</span>
                  )}
                </Link>
              ) : (
                <div aria-disabled="true" className={`relative flex h-[92px] flex-col items-center justify-center gap-1 rounded-2xl text-center opacity-60 sm:h-[104px] ${it.tone}`}>
                  <span>{it.icon}</span>
                  <span className="text-[13px] font-extrabold">{it.label}</span>
                  {it.sub && (
                    <span className="absolute right-1.5 top-1.5 rounded-full bg-chip/90 px-1.5 py-px text-[10px] font-bold text-muted">{it.sub}</span>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** 탭으로 고르는 목록 (각 탭 내용은 서버에서 만들어 넘긴다) */
export function TabbedList({ tabs }: { tabs: { label: string; content: React.ReactNode }[] }) {
  const [k, setK] = useState(0);
  return (
    <div>
      <div className="-mx-5 flex gap-5 overflow-x-auto border-b border-line px-5 [scrollbar-width:none]" role="tablist">
        {tabs.map((t, j) => (
          <button
            key={t.label}
            role="tab"
            aria-selected={j === k}
            onClick={() => setK(j)}
            className={`shrink-0 border-b-[2.5px] pb-2.5 text-[15px] ${j === k ? "border-ink font-extrabold" : "border-transparent text-muted"}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel">{tabs[k].content}</div>
    </div>
  );
}
