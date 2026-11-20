import type { Metadata } from "next";
import { CATEGORIES, type CategoryKey } from "@/lib/data";
import { CategoryList } from "@/components/CategoryList";

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(CATEGORIES).map((category) => ({ category }));
}

type Props = { params: Promise<{ category: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = CATEGORIES[(await params).category as CategoryKey];
  return {
    title: `${c.name} 가격 비교·최저가`,
    description: `${c.name} 인기 상품의 가격 변동, kg당 가격, 지금 사도 되는 가격인지 비교하세요.`,
  };
}

export default async function CategoryPage({ params }: Props) {
  return <CategoryList category={(await params).category as CategoryKey} sort="popular" page={1} />;
}
