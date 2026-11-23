"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "./Logo";
import { DragRail } from "./DragRail";
import { NAV_ITEMS, NavIcon, isActive } from "./BottomNav";

const TABS = [
  { href: "/", label: "홈" },
  { href: "/c/dog-food/", label: "강아지 사료" },
  { href: "/c/dog-supplement/", label: "강아지 영양제" },
  { href: "/c/cat-food/", label: "고양이 사료" },
  { href: "/c/cat-supplement/", label: "고양이 영양제" },
];

export function AppHeader({ hidden = [] }: { hidden?: string[] }) {
  const path = usePathname() ?? "/";
  const active = (href: string) => isActive(path, href);
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-[760px] items-center gap-2 px-4">
        <Link href="/" aria-label="펫프라이스 홈">
          <Logo />
        </Link>
        {/* PC에서는 하단 메뉴 대신 헤더에 메뉴를 둔다 */}
        <nav aria-label="메뉴" className="ml-auto hidden items-center gap-1 lg:flex">
          {NAV_ITEMS.slice(1).map((it) => (
            <Link
              key={it.href}
              href={it.href}
              className={`flex items-center gap-1.5 rounded-full px-3 py-2 text-sm hover:bg-surface-2 ${isActive(path, it.href) ? "font-bold text-brand" : "text-muted"}`}
            >
              <NavIcon href={it.href}>{it.icon}</NavIcon>
              {it.label}
            </Link>
          ))}
        </nav>
        <Link href="/search/" aria-label="검색" className="ml-auto flex h-10 w-10 items-center justify-center rounded-full hover:bg-surface-2 lg:ml-2">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" strokeLinecap="round" />
          </svg>
        </Link>
      </div>
      {/* 높이를 고정한다 (h-14 + h-10 + 테두리 1px = 97px). 분류 페이지의 정렬 바가 이 아래에 붙는다 */}
      <nav aria-label="분류" className="mx-auto max-w-[760px]">
        <DragRail className="flex h-10 gap-5 overflow-x-auto px-4 text-[15px] whitespace-nowrap">
          {TABS.filter((t) => !hidden.includes(t.href)).map((t) => (
            <Link
              key={t.href}
              href={t.href}
              className={`flex items-end border-b-2 pb-2.5 ${active(t.href) ? "border-ink font-bold text-ink" : "border-transparent text-muted"}`}
            >
              {t.label}
            </Link>
          ))}
        </DragRail>
      </nav>
    </header>
  );
}
