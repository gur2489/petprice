import type { Metadata } from "next";
import Link from "next/link";
import { SearchBox } from "@/components/SearchBox";
import { DogSamoyed, KibbleBowl, Trophy, OpenBook } from "@/components/CuteIcons";

export const metadata: Metadata = { title: "페이지를 찾을 수 없어요", robots: { index: false } };

const LINKS = [
  { href: "/best/", label: "조건별 순위", icon: <Trophy className="h-9 w-9" />, tone: "bg-butter-soft" },
  { href: "/c/dog-food/", label: "강아지 사료", icon: <KibbleBowl className="h-9 w-9" />, tone: "bg-brand-soft" },
  { href: "/tools/feeding/", label: "급여량 계산", icon: <span className="text-3xl font-black text-mint">g</span>, tone: "bg-mint-soft" },
  { href: "/guide/", label: "사료 가이드", icon: <OpenBook className="h-9 w-9" />, tone: "bg-lilac-soft" },
];

export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center px-6 py-12 text-center">
      <div className="relative">
        <span className="flex h-32 w-32 items-center justify-center rounded-full bg-brand-soft">
          <DogSamoyed className="h-24 w-24" />
        </span>
        <span className="absolute -right-2 top-0 rounded-full bg-brand px-2.5 py-1 text-sm font-black text-white shadow">404</span>
      </div>
      <h1 className="mt-6 text-[22px] font-black tracking-tight">어라, 밥그릇이 비어 있어요</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        찾는 페이지가 없어요. 주소가 바뀌었거나
        <br />
        판매가 끝난 상품일 수 있어요.
      </p>
      <div className="mt-6 w-full max-w-sm">
        <SearchBox />
      </div>
      <ul className="mt-6 grid w-full max-w-sm grid-cols-2 gap-2">
        {LINKS.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className={`flex items-center gap-2.5 rounded-2xl px-3.5 py-3 text-left text-[15px] font-extrabold ${l.tone}`}>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center">{l.icon}</span>
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/" className="mt-6 text-sm font-bold text-brand">
        홈으로 가기 ›
      </Link>
    </div>
  );
}
