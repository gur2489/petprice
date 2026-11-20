"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  {
    href: "/",
    label: "홈",
    icon: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />,
  },
  {
    href: "/c/dog-food/",
    label: "강아지",
    match: "/c/dog",
    icon: (
      <>
        <path d="M5 9c-1.5-2-1-5 1-5.5S9 6 9 6m10 3c1.5-2 1-5-1-5.5S15 6 15 6" />
        <path d="M6 10a6 6 0 0 1 12 0v4a6 6 0 0 1-12 0z" />
        <circle cx="10" cy="11" r=".6" fill="currentColor" />
        <circle cx="14" cy="11" r=".6" fill="currentColor" />
      </>
    ),
  },
  {
    href: "/c/cat-food/",
    label: "고양이",
    match: "/c/cat",
    icon: (
      <>
        <path d="M5 4l3 4m11-4-3 4" />
        <path d="M5 4v8a7 7 0 0 0 14 0V4" />
        <circle cx="10" cy="12" r=".6" fill="currentColor" />
        <circle cx="14" cy="12" r=".6" fill="currentColor" />
      </>
    ),
  },
  {
    href: "/search/",
    label: "검색",
    icon: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </>
    ),
  },
  {
    href: "/compare/",
    label: "성분 비교",
    icon: (
      <>
        <rect x="3" y="4" width="7" height="16" rx="1.5" />
        <rect x="14" y="4" width="7" height="16" rx="1.5" />
        <path d="M5.5 9h2m-2 4h2m9-4h2m-2 4h2" />
      </>
    ),
  },
];

const ABOUT = {
  href: "/about/",
  label: "비교 기준",
  match: "/about",
  icon: (
    <>
      <path d="M4 19V5M4 19h16" />
      <path d="m7 15 4-4 3 2 5-6" />
    </>
  ),
};

export function BottomNav({ hideCat = false }: { hideCat?: boolean }) {
  const path = usePathname() ?? "/";
  // 고양이 상품이 아직 없으면 빈 페이지 대신 비교 기준 안내로 보낸다
  const items = hideCat ? ITEMS.map((it) => (it.label === "고양이" ? ABOUT : it)) : ITEMS;
  return (
    <nav className="sticky bottom-0 z-20 grid grid-cols-5 border-t border-line bg-surface/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
      {items.map((it) => {
        const on = it.href === "/" ? path === "/" : path.startsWith(it.match ?? it.href);
        return (
          <Link key={it.href} href={it.href} className={`flex flex-col items-center gap-0.5 py-2 text-[11px] ${on ? "text-brand font-bold" : "text-muted"}`}>
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              {it.icon}
            </svg>
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}
