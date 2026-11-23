import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { SITE_NAME, SITE_URL } from "@/lib/format";
import { COUPANG_DISCLOSURE } from "@/lib/coupang";
import { CATEGORIES, getCategoryProducts, type CategoryKey } from "@/lib/data";
import { CoupangBanner } from "@/components/CoupangBanner";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { CompareDock, ComparePanel } from "@/components/CompareDock";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} - 강아지·고양이 사료·영양제 성분 비교`,
    template: `%s | ${SITE_NAME}`,
  },
  description:
    "강아지·고양이 사료와 영양제의 단백질·지방·탄수화물 함량과 원료 구성을 한눈에 보고 나란히 비교하세요.",
  openGraph: { type: "website", siteName: SITE_NAME, locale: "ko_KR" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#ff6b3d" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  // 상품이 아직 없는 분류는 상단 탭에서 숨긴다
  const emptyCategoryHrefs = (Object.keys(CATEGORIES) as CategoryKey[])
    .filter((k) => getCategoryProducts(k).length === 0)
    .map((k) => `/c/${k}/`);
  return (
    <html lang="ko">
      <head>
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body className="min-h-screen">
        {/* 휴대폰은 한 줄, PC(1024px 이상)는 본문 + 오른쪽 비교 칸 두 줄 */}
        <div className="relative mx-auto flex min-h-screen max-w-[1240px] flex-col bg-bg lg:shadow-[0_0_40px_rgba(0,0,0,0.06)]">
          <AppHeader hidden={emptyCategoryHrefs} />
          <p className="border-b border-line bg-surface px-4 py-1 text-[10.5px] leading-snug text-muted/80">{COUPANG_DISCLOSURE}</p>
          <div className="flex flex-1 items-start">
            <main className="min-w-0 flex-1 self-stretch">{children}</main>
            <ComparePanel />
          </div>
          <CoupangBanner />
          <footer className="space-y-2 bg-surface-2 px-4 py-6 text-xs text-muted">
            <p>
              성분 정보는 제품 상세페이지의 성분표를 옮겨 적은 것으로, 제품 리뉴얼에 따라 다를 수 있어요.
              상품 이미지의 권리는 각 브랜드와 판매자에게 있습니다.
            </p>
            <p className="flex gap-3">
              <Link href="/about/" className="hover:text-ink">서비스 소개</Link>
              <Link href="/guide/" className="hover:text-ink">가이드</Link>
              <Link href="/privacy/" className="hover:text-ink">개인정보처리방침</Link>
            </p>
            <p>© {SITE_NAME}</p>
          </footer>
          <CompareDock />
          <BottomNav />
        </div>
      </body>
    </html>
  );
}
