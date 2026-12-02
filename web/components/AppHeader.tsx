"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "./Logo";
import { DragRail } from "./DragRail";
import { isActive } from "./BottomNav";
import { COMMUNITY_ON, useMe } from "@/lib/community";

// 위쪽 메뉴 (2026-11-27 시안 A, 2026-12-02 브랜드 추가). 강아지·고양이 안에서 사료·간식·영양제·용품을 고른다 (SpeciesTiles)
// match: 이 주소로 시작하면 그 탭에 불이 들어온다 (강아지 → 강아지 사료·영양제 모두)
const TABS = [
  { href: "/", label: "홈", match: "/" },
  { href: "/ranking/", label: "랭킹", match: "/ranking/" },
  { href: "/c/dog-food/", label: "강아지", match: "/c/dog-" },
  { href: "/c/cat-food/", label: "고양이", match: "/c/cat-" },
  // 브랜드별 보기: 예전엔 맨 아래 바닥글에만 있어 잘 안 보였다 (2026-12-02)
  { href: "/brand/", label: "브랜드", match: "/brand/" },
  { href: "/guide/", label: "가이드", match: "/guide/" },
  ...(COMMUNITY_ON ? [{ href: "/community/", label: "커뮤니티", match: "/community/" }] : []),
];

/** 앱 화면 머리: 로고·검색 + 탭 (높이 97px 고정: 분류 페이지의 정렬 바가 이 아래에 붙는다) */
export function AppHeader({ hidden = [] }: { hidden?: string[] }) {
  const path = usePathname() ?? "/";
  // 관리자로 로그인했을 때만 관리자 화면 바로가기를 보여 준다 (다른 사람에게는 보이지 않음)
  const { me } = useMe();
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-bg">
      <div className="flex h-14 items-center gap-1 px-5">
        <Link href="/" aria-label="멍냥밥 홈">
          <Logo />
        </Link>
        {me?.role === "admin" && (
          <Link
            href="/admin/"
            className={`ml-auto mr-1 rounded-full px-3 py-1.5 text-[13px] font-extrabold ${path.startsWith("/admin/") ? "bg-ink text-bg" : "bg-surface-2 text-ink"}`}
          >
            관리자
          </Link>
        )}
        <Link href="/search/" aria-label="검색" className={`${me?.role === "admin" ? "" : "ml-auto "}flex h-10 w-10 items-center justify-center rounded-full hover:bg-surface-2`}>
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" strokeLinecap="round" />
          </svg>
        </Link>
        <Link href="/saved/" aria-label="찜한 상품" className="-mr-2 flex h-10 w-10 items-center justify-center rounded-full hover:bg-surface-2">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round">
            <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />
          </svg>
        </Link>
      </div>
      <nav aria-label="메뉴">
        <DragRail className="flex h-10 gap-3 overflow-x-auto px-3 text-[15px] whitespace-nowrap">
          {TABS.filter((t) => !hidden.includes(t.href)).map((t) => (
            <Link
              key={t.href}
              href={t.href}
              className={`flex items-end border-b-[2.5px] px-2 pb-2 ${isActive(path, t.match) ? "border-ink font-extrabold text-ink" : "border-transparent text-muted"}`}
            >
              {t.label}
            </Link>
          ))}
        </DragRail>
      </nav>
    </header>
  );
}
