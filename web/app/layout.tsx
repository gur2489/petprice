import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { SITE_NAME, SITE_URL } from "@/lib/format";
import { COUPANG_DISCLOSURE, coupangEnabled } from "@/lib/coupang";
import { CoupangBanner } from "@/components/CoupangBanner";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { SidePanel } from "@/components/SidePanel";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} - 강아지·고양이 사료·영양제 가격 변동과 최저가`,
    template: `%s | ${SITE_NAME}`,
  },
  description:
    "강아지·고양이 사료와 영양제의 가격 변동 그래프, kg당 가격, 지금 사도 되는 가격인지 한눈에 확인하세요.",
};

export const viewport: Viewport = { themeColor: "#ff6b3d" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko">
      <head>
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body className="min-h-screen">
        <div className="mx-auto flex max-w-[960px] justify-center">
          <SidePanel />
          <div className="relative flex min-h-screen w-full max-w-[480px] flex-col bg-bg shadow-[0_0_40px_rgba(0,0,0,0.08)]">
            <AppHeader />
            {coupangEnabled() && (
              <p className="bg-surface-2 px-4 py-1.5 text-[11px] leading-snug text-muted">{COUPANG_DISCLOSURE}</p>
            )}
            <main className="flex-1">{children}</main>
            <CoupangBanner />
            <footer className="space-y-2 bg-surface-2 px-4 py-6 text-xs text-muted">
              <p>
                가격은 쇼핑몰의 공개 상품 정보를 하루 한 번 수집한 값입니다. 쿠폰·회원 할인·배송비에 따라 실제 결제
                금액은 다를 수 있으니 구매 전에 쇼핑몰에서 확인하세요. 상품 이미지의 권리는 각 브랜드와 쇼핑몰에 있습니다.
              </p>
              <p className="flex gap-3">
                <Link href="/about/" className="hover:text-ink">서비스 소개</Link>
                <Link href="/privacy/" className="hover:text-ink">개인정보처리방침</Link>
              </p>
              <p>© {SITE_NAME}</p>
            </footer>
            <BottomNav />
          </div>
        </div>
      </body>
    </html>
  );
}
