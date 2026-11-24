import { ImageResponse } from "next/og";
import { getProduct, getProducts } from "@/lib/data";
import { OG_SIZE, PlainOg, ProductOg, ogFonts } from "@/lib/og";

// 상품 공유 이미지: /og/p/<상품 아이디>.png (확장자가 있어야 정적 호스팅에서 image/png 로 나간다)
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return getProducts().map((p) => ({ file: `${p.id}.png` }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const p = getProduct((await params).file.replace(/\.png$/, ""));
  return new ImageResponse(p ? <ProductOg p={p} /> : <PlainOg title="사료 성분 비교" sub="수분 제외 기준으로 나란히" />, { ...OG_SIZE, fonts: await ogFonts() });
}
