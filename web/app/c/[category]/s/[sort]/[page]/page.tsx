import type { Metadata } from "next";
import { CATEGORIES, SORTS, type CategoryKey, type SortKey } from "@/lib/data";
import { CategoryList, pageCount } from "@/components/CategoryList";

export const dynamicParams = false;

const OTHER_SORTS = (Object.keys(SORTS) as SortKey[]).filter((s) => s !== "popular");

export function generateStaticParams() {
  return (Object.keys(CATEGORIES) as CategoryKey[]).flatMap((category) =>
    OTHER_SORTS.flatMap((sort) =>
      Array.from({ length: pageCount(category, sort) - 1 }, (_, i) => ({ category, sort, page: String(i + 2) })),
    ),
  );
}

type Props = { params: Promise<{ category: string; sort: string; page: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category, sort, page } = await params;
  return {
    title: `${CATEGORIES[category as CategoryKey].name} ${SORTS[sort as SortKey]} ${page}페이지`,
    robots: { index: false },
  };
}

export default async function CategorySortPagedPage({ params }: Props) {
  const { category, sort, page } = await params;
  return <CategoryList category={category as CategoryKey} sort={sort as SortKey} page={Number(page)} />;
}
