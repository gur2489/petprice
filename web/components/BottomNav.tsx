"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSaved } from "./CompareButton";
import { NumBadge } from "./NumBadge";
import { COMMUNITY_ON } from "@/lib/community";

/** 하단 메뉴(휴대폰)와 헤더 메뉴(PC)가 같이 쓴다. 상품 분류는 상단 탭에만 둔다. */
const BASE_ITEMS = [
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
    href: "/my-pet/",
    label: "마이펫",
    icon: (
      <>
        <ellipse cx="12" cy="15.5" rx="4.2" ry="3.6" />
        <circle cx="6.5" cy="10.5" r="1.7" />
        <circle cx="9.6" cy="6.6" r="1.7" />
        <circle cx="14.4" cy="6.6" r="1.7" />
        <circle cx="17.5" cy="10.5" r="1.7" />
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
];

const COMMUNITY_ITEM = {
  href: "/community/",
  label: "커뮤니티",
  icon: (
    <>
      <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5z" />
      <path d="M8.5 9h7M8.5 12.5h4.5" />
    </>
  ),
};

/** 커뮤니티가 켜지면 '최근 본' 자리에 커뮤니티 (최근 본은 찜 화면에서 간다) */
export const NAV_ITEMS = COMMUNITY_ON ? [BASE_ITEMS[0], BASE_ITEMS[1], BASE_ITEMS[2], COMMUNITY_ITEM, BASE_ITEMS[3]] : BASE_ITEMS;

export function isActive(path: string, href: string) {
  return href === "/" ? path === "/" : path.startsWith(href);
}

function SavedCount() {
  const n = useSaved().length;
  return n ? (
    <NumBadge n={n > 9 ? "9+" : n} size={17} fontSize={n > 9 ? 8.5 : 10} bg="var(--low)" className="absolute -right-2 -top-1" />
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

/** 하단 메뉴 (높이 60px: CompareDock, 상품 상세 구매 바가 이 위에 붙는다) */
export function BottomNav() {
  const path = usePathname() ?? "/";
  return (
    <nav className="sticky bottom-0 z-20 grid grid-cols-5 border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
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
