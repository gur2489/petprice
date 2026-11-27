"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { loginHref, useMe } from "@/lib/community";

const TABS = [
  { href: "/admin/", label: "대시보드" },
  { href: "/admin/products/", label: "상품 관리" },
  { href: "/admin/prices/", label: "가격 확인" },
  { href: "/admin/adds/", label: "상품 추가" },
  { href: "/admin/sizes/", label: "용량 확인" },
  { href: "/community/admin/", label: "신고 관리" },
];

/** 관리자 화면 공통: 관리자 로그인 확인 + 위쪽 탭 */
export function AdminShell({ children }: { children: React.ReactNode }) {
  const { me, loaded } = useMe();
  const path = usePathname();
  if (!loaded) return <p className="px-5 py-16 text-center text-sm text-muted">확인하는 중…</p>;
  if (me?.role !== "admin")
    return (
      <div className="px-5 py-16 text-center text-sm text-muted">
        <p>관리자만 볼 수 있어요.</p>
        {!me && (
          <a href={loginHref(path ?? "/admin/")} className="mt-3 inline-block rounded-full bg-[#FEE500] px-4 py-2 font-bold text-black/85">
            카카오로 로그인
          </a>
        )}
      </div>
    );
  return (
    <div className="pb-10">
      <nav className="sticky top-0 z-10 flex gap-1 overflow-x-auto border-b border-line bg-bg px-4 py-2 [scrollbar-width:none]">
        {TABS.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-bold ${path === t.href ? "bg-ink text-bg" : "text-muted hover:bg-surface-2"}`}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
