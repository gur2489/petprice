import type { MetadataRoute } from "next";
import { SITE_NAME } from "@/lib/format";

export const dynamic = "force-static";

/** 홈 화면에 추가(PWA): 휴대폰에서 앱처럼 설치해 주소창 없이 연다 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${SITE_NAME} - 사료 성분 비교`,
    short_name: SITE_NAME,
    description: "강아지·고양이 사료와 영양제의 성분을 수분 제외 기준으로 나란히 비교해요.",
    start_url: "/?utm_source=homescreen",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ff6b3d",
    lang: "ko",
    categories: ["shopping", "lifestyle"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "성분 비교", url: "/compare/" },
      { name: "급여량 계산기", url: "/tools/feeding/" },
      { name: "마이펫", url: "/my-pet/" },
    ],
  };
}
