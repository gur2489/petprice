import Link from "next/link";
import { topBrands } from "@/lib/data";
import { Logo } from "./Logo";
import { SearchBox } from "./SearchBox";

/** PC 화면 왼쪽 소개 패널 (모바일에서는 숨김) */
export function SidePanel() {
  const brands = topBrands(10);
  return (
    <aside className="sticky top-0 hidden h-screen w-[420px] shrink-0 flex-col justify-center gap-8 px-10 lg:flex">
      <Link href="/">
        <Logo size="lg" />
      </Link>
      <div>
        <p className="text-3xl leading-snug font-medium">
          이 사료, 성분은
          <br />
          <b className="font-extrabold text-brand">정말 괜찮을까?</b>
        </p>
        <p className="mt-3 text-muted">
          수분을 뺀 같은 기준으로 단백질·지방·탄수화물을 계산해 사료를 나란히 비교해 드려요.
        </p>
      </div>
      <SearchBox size="lg" placeholder="어떤 사료를 찾으세요?" />
      <div className="flex flex-wrap gap-2">
        {brands.map((b) => (
          <Link
            key={b}
            href={`/search/?q=${encodeURIComponent(b)}`}
            className="rounded-full bg-surface/80 px-3.5 py-1.5 text-sm font-medium shadow-sm hover:bg-surface"
          >
            {b}
          </Link>
        ))}
      </div>
    </aside>
  );
}
