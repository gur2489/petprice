import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GUIDES, getGuide } from "@/lib/guides";

export const dynamicParams = false;

export function generateStaticParams() {
  return GUIDES.map((g) => ({ slug: g.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const g = getGuide((await params).slug);
  if (!g) return {};
  return { title: g.title, description: g.summary, alternates: { canonical: `/guide/${g.slug}/` }, openGraph: { type: "article" } };
}

export default async function GuidePage({ params }: Props) {
  const g = getGuide((await params).slug);
  if (!g) notFound();
  const others = GUIDES.filter((x) => x.slug !== g.slug);
  return (
    <div className="min-h-full">
      <article className="space-y-4 bg-surface px-4 py-6 md:px-8">
        <Link href="/guide/" className="-mx-1 inline-block px-1 py-1.5 text-sm text-muted">
          가이드 ›
        </Link>
        <h1 className="text-2xl font-black leading-snug">{g.title}</h1>
        <p className="text-muted">{g.summary}</p>
        <p className="text-xs text-muted">최종 수정 {g.updated.replaceAll("-", ".")}</p>
        <div className="space-y-4">{g.body}</div>
        <div className="flex flex-wrap gap-2 pt-4">
          <Link href="/c/dog-food/" className="rounded-full bg-brand px-4 py-2 text-sm font-bold text-white">
            강아지 사료 비교하기
          </Link>
          <Link href="/ranking/" className="rounded-full bg-ink px-4 py-2 text-sm font-bold text-bg">
            성분 랭킹 보기
          </Link>
        </div>
      </article>
      <section className="space-y-2 px-4 py-6">
        <h2 className="font-extrabold">다른 가이드</h2>
        <ul className="space-y-2">
          {others.map((o) => (
            <li key={o.slug}>
              <Link href={`/guide/${o.slug}/`} className="block rounded-xl bg-surface p-3 text-sm ring-1 ring-line hover:ring-brand">
                <b>{o.title}</b>
                <span className="mt-0.5 block text-xs text-muted">{o.summary}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
