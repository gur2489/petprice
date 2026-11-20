import type { Metadata } from "next";
import { CATEGORIES, type CategoryKey } from "@/lib/data";
import { CategoryList, pageCount } from "@/components/CategoryList";

export const dynamicParams = false;

export function generateStaticParams() {
  return (Object.keys(CATEGORIES) as CategoryKey[]).flatMap((category) =>
    Array.from({ length: pageCount(category, "popular") - 1 }, (_, i) => ({ category, page: String(i + 2) })),
  );
}

type Props = { params: Promise<{ category: string; page: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category, page } = await params;
  return { title: `${CATEGORIES[category as CategoryKey].name} 가격 비교 ${page}페이지` };
}

export default async function CategoryPagedPage({ params }: Props) {
  const { category, page } = await params;
  return <CategoryList category={category as CategoryKey} sort="popular" page={Number(page)} />;
}
