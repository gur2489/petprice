import type { Metadata } from "next";
import { CATEGORIES, getCategoryProducts, isGoods, sortKeysFor, sortLabel, type CategoryKey, type SortKey } from "@/lib/data";
import { CategoryList, pageCount, UnlistedList, unlistedPageCount } from "@/components/CategoryList";

// 주소 형태 (하나의 경로로 처리해서, 상품이 적어 2페이지가 없어도 빌드가 실패하지 않게 한다)
//   /c/dog-food/               추천순 1페이지
//   /c/dog-food/2/             추천순 2페이지
//   /c/dog-food/s/protein/     단백질 높은순 1페이지
//   /c/dog-food/s/protein/2/   단백질 높은순 2페이지
//   /c/dog-food/unlisted/      성분 정보를 아직 못 구한 사료 (사료 목록에서 뺀 상품, 2026-12-02)
export const dynamicParams = false;

export function generateStaticParams() {
  return (Object.keys(CATEGORIES) as CategoryKey[]).flatMap((category) =>
    sortKeysFor(category).flatMap((sort) => {
      const prefix = sort === "popular" ? [] : ["s", sort];
      return Array.from({ length: pageCount(category, sort) }, (_, i) => ({
        category,
        rest: i === 0 ? prefix : [...prefix, String(i + 1)],
      }));
    }).concat(
      Array.from({ length: unlistedPageCount(category) }, (_, i) => ({
        category,
        rest: i === 0 ? ["unlisted"] : ["unlisted", String(i + 1)],
      })),
    ),
  );
}

type Props = { params: Promise<{ category: string; rest?: string[] }> };

function parse(rest: string[] = []): { sort: SortKey; page: number; unlisted?: boolean } {
  if (rest[0] === "unlisted") return { sort: "popular", page: Number(rest[1] ?? 1), unlisted: true };
  if (rest[0] === "s") return { sort: rest[1] as SortKey, page: Number(rest[2] ?? 1) };
  return { sort: "popular", page: Number(rest[0] ?? 1) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category, rest } = await params;
  const { sort, page, unlisted } = parse(rest);
  const c = CATEGORIES[category as CategoryKey];
  if (unlisted) return { title: `성분 정보를 아직 못 구한 ${c.name}${page > 1 ? ` ${page}페이지` : ""}`, robots: { index: false } };
  const goods = isGoods(category);
  const base = sort === "popular" ? `${c.name} ${goods ? "가격" : "성분"} 비교` : `${c.name} ${sortLabel(sort, category as CategoryKey)}`;
  // 아직 상품이 없는 분류(간식·용품 준비 중)는 검색에 올리지 않는다
  const empty = getCategoryProducts(category as CategoryKey).length === 0;
  return {
    title: page > 1 ? `${base} ${page}페이지` : base,
    description: (goods ? `${c.name}의 쿠팡 가격을 비교하세요.` : `${c.name}의 단백질·지방·탄수화물 함량과 주원료를 비교하세요.`)
      + (sort === "popular" ? "" : ` ${sortLabel(sort, category as CategoryKey)}` + " 목록이에요.") + (page > 1 ? ` (${page}페이지)` : ""),
    robots: empty || page > 1 || sort !== "popular" ? { index: false } : undefined,
    // 정렬만 다른 페이지는 기본(추천순) 페이지를 대표 주소로 둔다
    alternates: { canonical: sort === "popular" && page > 1 ? `/c/${category}/${page}/` : `/c/${category}/` },
  };
}

export default async function CategoryPage({ params }: Props) {
  const { category, rest } = await params;
  const { sort, page, unlisted } = parse(rest);
  if (unlisted) return <UnlistedList category={category as CategoryKey} page={page} />;
  return <CategoryList category={category as CategoryKey} sort={sort} page={page} />;
}
