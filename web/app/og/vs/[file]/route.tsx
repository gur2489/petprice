import { ImageResponse } from "next/og";
import { parseVs, vsPairs, vsSlug } from "@/lib/similar";
import { OG_SIZE, PlainOg, VsOg, ogFonts } from "@/lib/og";

// A vs B 페이지 공유 이미지: /og/vs/<비교 주소>.png
// (선택형 경로 /vs/[[...pair]] 에는 opengraph-image 를 둘 수 없어서 따로 만든다)
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return vsPairs().map(([a, b]) => ({ file: `${vsSlug(a, b)}.png` }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const pair = parseVs((await params).file.replace(/\.png$/, ""));
  return new ImageResponse(pair ? <VsOg a={pair[0]} b={pair[1]} /> : <PlainOg title="많이 비교하는 사료" sub="둘 중 뭐가 다를까?" />, {
    ...OG_SIZE,
    fonts: await ogFonts(),
  });
}
