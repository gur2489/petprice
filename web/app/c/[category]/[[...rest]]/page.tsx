import type { Metadata } from "next";
import { CATEGORIES, SORTS, type CategoryKey, type SortKey } from "@/lib/data";
import { CategoryList, pageCount } from "@/components/CategoryList";

// 주소 형태 (하나의 경로로 처리해서, 상품이 적어 2페이지가 없어도 빌드가 실패하지 않게 한다)
//   /c/dog-food/               추천순 1페이지
//   /c/dog-food/2/             추천순 2페이지
//   /c/dog-food/s/protein/     단백질 높은순 1페이지
//   /c/dog-food/s/protein/2/   단백질 높은순 2페이지
export const dynamicParams = false;

const SORT_KEYS = Object.keys(SORTS) as SortKey[];

export function generateStaticParams() {
  return (Object.keys(CATEGORIES) as CategoryKey[]).flatMap((category) =>
    SORT_KEYS.flatMap((sort) => {
      const prefix = sort === "popular" ? [] : ["s", sort];
      return Array.from({ length: pageCount(category, sort) }, (_, i) => ({
        category,
        rest: i === 0 ? prefix : [...prefix, String(i + 1)],
      }));
    }),
  );
}

type Props = { params: Promise<{ category: string; rest?: string[] }> };

function parse(rest: string[] = []): { sort: SortKey; page: number } {
  if (rest[0] === "s") return { sort: rest[1] as SortKey, page: Number(rest[2] ?? 1) };
  return { sort: "popular", page: Number(rest[0] ?? 1) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category, rest } = await params;
  const { sort, page } = parse(rest);
  const c = CATEGORIES[category as CategoryKey];
  const base = sort === "popular" ? `${c.name} 성분 비교` : `${c.name} ${SORTS[sort]}`;
  return {
    title: page > 1 ? `${base} ${page}페이지` : base,
    description: `${c.name}의 단백질·지방·탄수화물 함량과 주원료를 비교하세요.`,
    robots: page > 1 || sort !== "popular" ? { index: false } : undefined,
    // 정렬만 다른 페이지는 기본(추천순) 페이지를 대표 주소로 둔다
    alternates: { canonical: sort === "popular" && page > 1 ? `/c/${category}/${page}/` : `/c/${category}/` },
  };
}

export default async function CategoryPage({ params }: Props) {
  const { category, rest } = await params;
  const { sort, page } = parse(rest);
  return <CategoryList category={category as CategoryKey} sort={sort} page={page} />;
}
