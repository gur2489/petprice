import type { Metadata } from "next";
import Link from "next/link";
import { SearchBox } from "@/components/SearchBox";

export const metadata: Metadata = { title: "페이지를 찾을 수 없어요", robots: { index: false } };

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 py-12 text-center">
      <p className="text-5xl font-black text-brand">404</p>
      <h1 className="text-xl font-extrabold">페이지를 찾을 수 없어요</h1>
      <p className="text-sm text-muted">주소가 바뀌었거나 판매가 끝난 상품일 수 있어요. 검색하거나 목록에서 찾아보세요.</p>
      <div className="w-full max-w-sm">
        <SearchBox />
      </div>
      <div className="flex gap-2">
        <Link href="/" className="rounded-xl bg-brand px-5 py-3 font-bold text-white">
          홈으로
        </Link>
        <Link href="/c/dog-food/" className="rounded-xl bg-surface px-5 py-3 font-bold ring-1 ring-line">
          강아지 사료 보기
        </Link>
      </div>
    </div>
  );
}
