import Link from "next/link";
import { getProducts, topBrands } from "@/lib/data";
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
          사료·영양제,
          <br />
          <b className="font-extrabold">지금 사도 되는 가격</b>일까?
        </p>
        <p className="mt-3 text-muted">
          {getProducts().length.toLocaleString()}개 상품 가격을 매일 기록하고 저점·고점을 알려드려요.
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
