import type { Metadata } from "next";
import { CATEGORIES, SORTS, type CategoryKey, type SortKey } from "@/lib/data";
import { CategoryList } from "@/components/CategoryList";

export const dynamicParams = false;

// 인기순은 /c/[category]/ 가 맡는다
const OTHER_SORTS = (Object.keys(SORTS) as SortKey[]).filter((s) => s !== "popular");

export function generateStaticParams() {
  return Object.keys(CATEGORIES).flatMap((category) => OTHER_SORTS.map((sort) => ({ category, sort })));
}

type Props = { params: Promise<{ category: string; sort: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category, sort } = await params;
  return { title: `${CATEGORIES[category as CategoryKey].name} ${SORTS[sort as SortKey]}` };
}

export default async function CategorySortPage({ params }: Props) {
  const { category, sort } = await params;
  return <CategoryList category={category as CategoryKey} sort={sort as SortKey} page={1} />;
}
