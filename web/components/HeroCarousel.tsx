"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { DragRail } from "./DragRail";

export type Slide = { href: string; eyebrow: string; title: string; sub: string; bg: string; emoji: string };

/** 홈 상단 배너. 옆으로 밀거나 4초마다 자동으로 넘어간다. */
export function HeroCarousel({ slides }: { slides: Slide[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onScroll = () => setIndex(Math.round(el.scrollLeft / el.clientWidth));
    el.addEventListener("scroll", onScroll, { passive: true });
    const timer = setInterval(() => {
      const next = (Math.round(el.scrollLeft / el.clientWidth) + 1) % slides.length;
      el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
    }, 4000);
    return () => {
      el.removeEventListener("scroll", onScroll);
      clearInterval(timer);
    };
  }, [slides.length]);

  return (
    <div className="relative">
      <DragRail railRef={ref} className="flex overflow-x-auto">
        {slides.map((s) => (
          <Link
            key={s.title}
            href={s.href}
            className="relative block w-full shrink-0 overflow-hidden px-6 py-8 text-white"
            style={{ background: s.bg, minHeight: 220 }}
          >
            <span className="absolute -right-6 -bottom-8 text-[150px] leading-none opacity-90 select-none">{s.emoji}</span>
            <p className="text-sm font-semibold opacity-90">{s.eyebrow}</p>
            <p className="mt-2 text-[28px] font-black leading-tight whitespace-pre-line drop-shadow-sm">{s.title}</p>
            <p className="mt-3 text-sm font-medium opacity-90">{s.sub}</p>
          </Link>
        ))}
      </DragRail>
      <span className="absolute bottom-3 right-4 rounded-full bg-black/35 px-2.5 py-0.5 text-xs font-semibold text-white tabular">
        {index + 1} / {slides.length}
      </span>
    </div>
  );
}
