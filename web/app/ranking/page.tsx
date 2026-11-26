import type { Metadata } from "next";
import Link from "next/link";
import { CATEGORIES, getCategoryProducts, sortedCategoryProducts, SORT_KEYS, type CategoryKey, type SortKey } from "@/lib/data";
import { ProductList } from "@/components/ProductRow";
import { categoryHref } from "@/components/CategoryList";

export const metadata: Metadata = {
  title: "사료 성분 랭킹",
  description: "수분을 뺀 기준으로 단백질이 높은 사료, 탄수화물·지방이 낮은 사료 순위를 확인하세요.",
  alternates: { canonical: "/ranking/" },
};

/** 랭킹 묶음: [정렬, 제목, 설명] (가격 정렬은 가격 기록이 생긴 뒤에만 보인다) */
const BOARDS: [SortKey, string, string][] = [
  ["protein", "단백질 높은 순", "수분을 뺀 기준 단백질 함량"],
  ["low-carb", "탄수화물 낮은 순", "100%에서 단백질·지방·섬유·회분을 뺀 추정값"],
  ["low-fat", "지방 낮은 순", "체중 관리가 필요할 때 참고하세요"],
  ["unit-price", "단위 가격 싼 순", "용량이 달라도 비교할 수 있는 가격 (사료 100g당 · 영양제 1g당)"],
  ["low-price", "쿠팡 가격 낮은 순", "하루 한 번 기록한 쿠팡 판매가"],
];
const TOP = 5;

export default function RankingPage() {
  const cats = (Object.keys(CATEGORIES) as CategoryKey[]).filter((k) => getCategoryProducts(k).length > 0);
  return (
    <div className="min-h-full space-y-6 px-5 py-6">
      <div>
        <h1 className="text-[26px] font-black tracking-tight">성분 랭킹</h1>
        <p className="text-sm text-muted">사료끼리 같은 기준으로 비교하려고 모든 순위는 수분을 뺀 함량으로 매겨요.</p>
        <Link href="/best/" className="mt-3 flex items-center gap-3 rounded-2xl bg-butter-soft px-4 py-3">
          <span className="min-w-0 flex-1 text-[14px]">
            <b className="block">조건별 순위</b>
            <span className="text-muted">닭 없는 사료, 시니어, 관절 성분까지 골라 보기</span>
          </span>
          <span className="text-muted" aria-hidden>
            ›
          </span>
        </Link>
        {cats.length > 1 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {cats.map((k) => (
              <a key={k} href={`#${k}`} className="rounded-full bg-surface px-3.5 py-1.5 text-sm font-semibold ring-1 ring-line">
                {CATEGORIES[k].name}
              </a>
            ))}
          </div>
        )}
      </div>

      {cats.map((cat) => (
        <section key={cat} id={cat} className="scroll-mt-28 space-y-6">
          {cats.length > 1 && <h2 className="text-lg font-black">{CATEGORIES[cat].name}</h2>}
          {BOARDS.filter(([sort]) => SORT_KEYS.includes(sort)).map(([sort, title, sub]) => {
            const list = sortedCategoryProducts(cat, sort);
            if (!list.length) return null;
            return (
              <div key={sort}>
                <div className="flex items-end justify-between gap-2 px-1">
                  <div>
                    <h3 className="text-[17px] font-extrabold">
                      {CATEGORIES[cat].name} {title}
                    </h3>
                    <p className="text-xs text-muted">{sub}</p>
                  </div>
                  {list.length > TOP && (
                    <Link href={categoryHref(cat, sort)} className="-my-2 shrink-0 px-2 py-2 text-sm text-muted hover:text-ink">
                      전체보기 ›
                    </Link>
                  )}
                </div>
                <ProductList products={list.slice(0, TOP)} ranked />
              </div>
            );
          })}
        </section>
      ))}
    </div>
  );
}
