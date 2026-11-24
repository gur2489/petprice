import Link from "next/link";
import { topBrands } from "@/lib/data";
import { Logo } from "./Logo";
import { brandSlug } from "@/lib/brands";

const QUICK = [
  { href: "/best/dog-high-protein/", label: "고단백" },
  { href: "/best/dog-low-fat/", label: "저지방" },
  { href: "/best/dog-low-carb/", label: "저탄수" },
  { href: "/best/dog-grain-free/", label: "그레인프리" },
];

/** PC(1024px 이상)에서 앱 화면 왼쪽에 보이는 브랜드 패널 */
export function SidePanel() {
  const brands = topBrands(4);
  return (
    <aside className="sticky top-0 hidden h-screen w-[380px] shrink-0 flex-col justify-center lg:flex">
      <Link href="/" aria-label="멍냥밥 홈" className="self-start">
        <Logo size="lg" />
      </Link>
      <p className="mt-5 text-[40px] leading-[1.25] font-black tracking-tight">
        사료 성분,
        <br />
        <span className="text-brand">같은 기준</span>으로 비교
      </p>
      <p className="mt-3 text-[15px] leading-relaxed text-muted">
        수분을 뺀 단백질·지방·탄수화물로
        <br />
        강아지·고양이 사료를 나란히 비교해요.
      </p>

      <form action="/search/" className="mt-8 flex items-center rounded-full bg-chip p-1.5 pl-6 shadow-[0_4px_20px_rgba(255,107,61,0.15)] ring-2 ring-brand">
        <input name="q" placeholder="어떤 사료를 찾으세요?" className="min-w-0 flex-1 bg-transparent text-[17px] text-ink outline-none placeholder:text-muted" />
        <button type="submit" aria-label="검색" className="flex h-12 w-12 items-center justify-center rounded-full bg-brand text-white">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden>
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" strokeLinecap="round" />
          </svg>
        </button>
      </form>

      <div className="mt-6 flex flex-wrap gap-2">
        {QUICK.map((q) => (
          <Link key={q.href} href={q.href} className="rounded-full bg-brand-soft px-4 py-2 text-[15px] font-semibold text-brand hover:bg-brand hover:text-white">
            {q.label}
          </Link>
        ))}
        {brands.map((b) => (
          <Link
            key={b}
            href={`/brand/${brandSlug(b)}/`}
            className="rounded-full bg-chip/80 px-4 py-2 text-[15px] font-semibold text-ink hover:bg-chip"
          >
            {b}
          </Link>
        ))}
      </div>

      <div className="mt-14 grid grid-cols-3 gap-2">
        <Link href="/guide/dry-matter/" className="rounded-2xl bg-chip/90 px-3.5 py-3 text-[13px] shadow-sm hover:bg-chip">
          <b className="block">수분 빼는 이유</b>
          <span className="text-muted">가이드 보기 ›</span>
        </Link>
        <Link href="/best/" className="rounded-2xl bg-chip/90 px-3.5 py-3 text-[13px] shadow-sm hover:bg-chip">
          <b className="block">조건별 순위</b>
          <span className="text-muted">고단백·저탄수 ›</span>
        </Link>
        <Link href="/tools/feeding/" className="rounded-2xl bg-chip/90 px-3.5 py-3 text-[13px] shadow-sm hover:bg-chip">
          <b className="block">급여량 계산기</b>
          <span className="text-muted">하루 몇 g? ›</span>
        </Link>
      </div>
    </aside>
  );
}
