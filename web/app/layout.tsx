import type { Metadata } from "next";
import Link from "next/link";
import { CATEGORIES } from "@/lib/data";
import { SITE_NAME, SITE_URL } from "@/lib/format";
import { COUPANG_DISCLOSURE, coupangEnabled } from "@/lib/coupang";
import { CoupangBanner } from "@/components/CoupangBanner";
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

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko">
      <head>
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body className="min-h-screen flex flex-col">
        <header className="sticky top-0 z-10 border-b border-line bg-surface/90 backdrop-blur">
          <div className="mx-auto max-w-5xl px-4 h-14 flex items-center gap-4">
            <Link href="/" className="font-bold text-lg shrink-0">
              🐾 {SITE_NAME}
            </Link>
            <nav className="flex gap-3 overflow-x-auto text-sm text-muted whitespace-nowrap">
              {Object.entries(CATEGORIES).map(([key, c]) => (
                <Link key={key} href={`/c/${key}/`} className="hover:text-ink">
                  {c.name}
                </Link>
              ))}
            </nav>
            <Link href="/search/" className="ml-auto shrink-0 text-sm rounded-full border border-line px-3 py-1 hover:bg-surface-2">
              검색
            </Link>
          </div>
        </header>
        {coupangEnabled() && (
          <div className="bg-surface-2 text-muted text-xs">
            <div className="mx-auto max-w-5xl px-4 py-2">{COUPANG_DISCLOSURE}</div>
          </div>
        )}
        <main className="flex-1 mx-auto w-full max-w-5xl px-4 py-6">{children}</main>
        <CoupangBanner />
        <footer className="border-t border-line text-xs text-muted">
          <div className="mx-auto max-w-5xl px-4 py-6 space-y-2">
            <p>
              가격은 각 쇼핑몰의 공개 상품 정보를 하루 한 번 수집한 값입니다. 실제 결제 금액은 쿠폰·회원 할인·배송비에
              따라 다를 수 있으니 구매 전에 쇼핑몰에서 확인하세요.
            </p>
            <p className="flex gap-3">
              <Link href="/about/" className="hover:text-ink">서비스 소개</Link>
              <Link href="/privacy/" className="hover:text-ink">개인정보처리방침</Link>
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
