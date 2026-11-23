"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSaved } from "./CompareButton";

/** 하단 메뉴(휴대폰)와 헤더 메뉴(PC)가 같이 쓴다. 상품 분류는 상단 탭에만 둔다. */
export const NAV_ITEMS = [
  {
    href: "/",
    label: "홈",
    icon: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />,
  },
  {
    href: "/ranking/",
    label: "랭킹",
    icon: (
      <>
        <path d="M8 21h8M12 17v4" />
        <path d="M7 4h10v5a5 5 0 0 1-10 0z" />
        <path d="M7 6H4a3 3 0 0 0 3 4m10-4h3a3 3 0 0 1-3 4" />
      </>
    ),
  },
  {
    href: "/saved/",
    label: "찜",
    icon: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />,
  },
  {
    href: "/recent/",
    label: "최근 본",
    icon: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7.5V12l3 2" />
      </>
    ),
  },
  {
    href: "/guide/",
    label: "가이드",
    icon: (
      <>
        <path d="M12 6.5C10 5 7 4.5 3.5 5v13.5C7 18 10 18.5 12 20c2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5Z" />
        <path d="M12 6.5V20" />
      </>
    ),
  },
];

export function isActive(path: string, href: string) {
  return href === "/" ? path === "/" : path.startsWith(href);
}

function SavedCount() {
  const n = useSaved().length;
  return n ? (
    <span className="absolute -right-2 -top-1 min-w-4 rounded-full bg-low px-1 text-center text-[10px] font-bold leading-4 text-white tabular">{n}</span>
  ) : null;
}

export function NavIcon({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <span className="relative">
      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
      {href === "/saved/" && <SavedCount />}
    </span>
  );
}

/** 휴대폰 하단 메뉴 (높이 60px: CompareDock, 상품 상세 구매 바가 이 위에 붙는다) */
export function BottomNav() {
  const path = usePathname() ?? "/";
  return (
    <nav className="sticky bottom-0 z-20 grid grid-cols-5 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      {NAV_ITEMS.map((it) => {
        const on = isActive(path, it.href);
        return (
          <Link
            key={it.href}
            href={it.href}
            className={`flex h-[59px] flex-col items-center justify-center gap-0.5 text-[11px] ${on ? "font-bold text-brand" : "text-muted"}`}
          >
            <NavIcon href={it.href}>{it.icon}</NavIcon>
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}
