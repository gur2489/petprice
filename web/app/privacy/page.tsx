import type { Metadata } from "next";
import { SITE_NAME } from "@/lib/format";

export const metadata: Metadata = { alternates: { canonical: "/privacy/" }, title: "개인정보처리방침" };

export default function PrivacyPage() {
  return (
    <article className="min-h-full space-y-4 bg-surface px-4 py-6 leading-relaxed text-sm">
      <h1 className="text-xl font-bold">개인정보처리방침</h1>
      <p>
        {SITE_NAME}(이하 “사이트”)는 회원가입 없이 이용할 수 있으며, 이름·연락처 같은 개인정보를 직접 수집하지 않습니다.
      </p>
      <h2 className="font-bold text-base">쿠키와 광고</h2>
      <p>
        사이트는 Google AdSense 등 제3자 광고 서비스를 이용할 수 있습니다. Google을 포함한 제3자 광고 사업자는 쿠키를
        사용해 이용자의 이 사이트 및 다른 사이트 방문 기록을 바탕으로 광고를 게재할 수 있습니다. 이용자는{" "}
        <a className="underline" href="https://adssettings.google.com" target="_blank" rel="noopener noreferrer">
          Google 광고 설정
        </a>
        에서 맞춤 광고를 끌 수 있습니다.
      </p>
      <h2 className="font-bold text-base">방문 통계</h2>
      <p>사이트 개선을 위해 개인을 식별할 수 없는 형태의 방문 통계를 수집할 수 있습니다.</p>
      <h2 className="font-bold text-base">외부 쇼핑몰 링크</h2>
      <p>
        상품의 “보러 가기” 링크는 외부 쇼핑몰로 이동합니다. 이동한 쇼핑몰의 개인정보 처리는 해당 쇼핑몰의 방침을 따릅니다.
      </p>
      <p className="text-muted">시행일: 2026년 11월 20일</p>
    </article>
  );
}
