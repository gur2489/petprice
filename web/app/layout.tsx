import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { SITE_NAME, SITE_URL } from "@/lib/format";
import { COUPANG_DISCLOSURE } from "@/lib/coupang";
import { CATEGORIES, getCategoryProducts, imageBacklogCount, type CategoryKey } from "@/lib/data";
import { CoupangBanner } from "@/components/CoupangBanner";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { CompareDock } from "@/components/CompareDock";
import { SidePanel } from "@/components/SidePanel";
import { PageDecor } from "@/components/PageDecor";
import { AnalyticsEvents } from "@/components/AnalyticsEvents";
import { SavedSync } from "@/components/SavedSync";
import { CoupangAppReturn } from "@/components/CoupangAppReturn";
import { AdminImageNotice } from "@/components/AdminImageNotice";
import { GoogleAnalytics } from "@next/third-parties/google";
import { GA_ID } from "@/lib/analytics";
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
  // 검색엔진 사이트 소유 확인 (네이버 서치어드바이저)
  verification: { other: { "naver-site-verification": "d3b8ca861f09f3c3cddda0f0a8303e1d47b5a273" } },
  // 아이폰 홈 화면에 추가했을 때 앱처럼 (주소창 없이) 열리게
  appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: "default" },
};

// viewportFit: cover 가 있어야 아이폰 홈 바·노치 여백(safe-area)이 계산된다
export const viewport: Viewport = { themeColor: "#ff6b3d", viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  // 상품이 아직 없는 분류는 상단 탭에서 숨긴다
  const emptyCategoryHrefs = (Object.keys(CATEGORIES) as CategoryKey[])
    .filter((k) => getCategoryProducts(k).length === 0)
    .map((k) => `/c/${k}/`);
  return (
    <html lang="ko">
      <head>
        {/* 예전 주소(petprice.pages.dev)와 www 로 들어오면 대표 주소로 옮긴다. SITE_URL 을 넣고 빌드했을 때만 켠다. */}
        {process.env.NEXT_PUBLIC_SITE_URL && (
          <script
            dangerouslySetInnerHTML={{
              __html: `(function(){var h=location.hostname;if(h==="petprice.pages.dev"||h==="www.${new URL(SITE_URL).hostname}")location.replace(${JSON.stringify(SITE_URL)}+location.pathname+location.search+location.hash)})()`,
            }}
          />
        )}
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body className="min-h-screen">
        {/* 펫프렌즈식 구성: PC는 왼쪽 브랜드 패널 + 가운데 앱 화면(최대 600px), 휴대폰은 앱 화면만 */}
        <PageDecor />
        <div className="mx-auto flex min-h-screen justify-center lg:gap-16">
          <SidePanel />
          <div className="relative flex min-h-screen w-full max-w-[600px] flex-col bg-bg sm:shadow-[0_0_60px_rgba(80,40,20,0.10)]">
            <AppHeader hidden={emptyCategoryHrefs} />
            {/* 쿠팡 파트너스 고지 (링크가 있는 화면에서 잘 보이게) */}
            <p className="bg-surface-2 px-5 py-1.5 text-[11px] leading-snug text-muted">{COUPANG_DISCLOSURE}</p>
            <main className="flex-1">{children}</main>
            <CoupangBanner />
            <footer className="space-y-2 bg-surface-2 px-5 py-8 text-xs text-muted">
              <p>
                성분 정보는 제품 상세페이지의 성분표를 옮겨 적은 것으로, 제품 리뉴얼에 따라 다를 수 있어요.
                상품 이미지의 권리는 각 브랜드와 판매자에게 있습니다.
              </p>
              <p className="flex flex-wrap gap-x-3 gap-y-1.5">
                <Link href="/best/" className="hover:text-ink">조건별 순위</Link>
                <Link href="/brand/" className="hover:text-ink">브랜드</Link>
                <Link href="/tools/feeding/" className="hover:text-ink">급여량 계산기</Link>
              </p>
              <p className="flex flex-wrap gap-x-3 gap-y-1.5">
                <Link href="/about/" className="hover:text-ink">서비스 소개</Link>
                <Link href="/guide/" className="hover:text-ink">가이드</Link>
                <Link href="/contact/" className="hover:text-ink">문의하기</Link>
                <Link href="/terms/" className="hover:text-ink">이용약관</Link>
                <Link href="/privacy/" className="hover:text-ink">개인정보처리방침</Link>
              </p>
              <p>© {SITE_NAME}</p>
            </footer>
            <CompareDock />
            <BottomNav />
          </div>
        </div>
        <AnalyticsEvents />
        {/* 로그인하면 찜 목록을 계정에도 저장 (가격 알림의 바탕) */}
        <SavedSync />
        {/* 아이폰: 쿠팡 앱에 다녀오면 남은 쿠팡 창을 닫는다 */}
        <CoupangAppReturn />
        {/* 관리자에게만: 이미지 성분 읽을 새 사료가 10개 이상 쌓이면 오른쪽 아래 알림 */}
        <AdminImageNotice count={imageBacklogCount()} />
      </body>
      {/* 구글 애널리틱스: 저장소 변수 GA_ID 가 있을 때만 */}
      {GA_ID && <GoogleAnalytics gaId={GA_ID} />}
    </html>
  );
}
