import type { Metadata } from "next";
import Link from "next/link";
import { GUIDES } from "@/lib/guides";

export const metadata: Metadata = {
  title: "사료 성분 가이드",
  description: "사료 성분표 읽는 법, 수분 제외 비교, 탄수화물 계산, 원료 목록과 그레인프리까지 쉽게 정리했어요.",
  alternates: { canonical: "/guide/" },
};

export default function GuideIndex() {
  return (
    <div className="min-h-full space-y-4 px-5 py-6">
      <div>
        <h1 className="text-[26px] font-black tracking-tight">사료 성분 가이드</h1>
        <p className="text-sm text-muted">포장지 숫자를 제대로 읽고 비교하는 법을 쉽게 정리했어요.</p>
      </div>
      <ol className="grid gap-3 md:grid-cols-2">
        {GUIDES.map((g, i) => (
          <li key={g.slug}>
            <Link href={`/guide/${g.slug}/`} className="block h-full rounded-2xl bg-surface p-4 ring-1 ring-line hover:ring-brand">
              <span className="text-xs font-black text-brand">가이드 {i + 1}</span>
              <p className="mt-1 font-extrabold">{g.title}</p>
              <p className="mt-1 text-sm leading-relaxed text-muted">{g.summary}</p>
            </Link>
          </li>
        ))}
        <li>
          <Link href="/about/" className="block h-full rounded-2xl bg-surface-2 p-4 hover:ring-1 hover:ring-brand">
            <span className="text-xs font-black text-muted">서비스</span>
            <p className="mt-1 font-extrabold">펫프라이스의 비교 기준</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">어떤 값으로 계산하고 무엇을 그레인프리로 표시하는지 알려 드려요.</p>
          </Link>
        </li>
      </ol>
    </div>
  );
}
