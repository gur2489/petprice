import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_EMAIL, SITE_NAME } from "@/lib/format";

export const metadata: Metadata = { title: "문의하기", description: "멍냥밥에 의견, 성분 정보 오류 제보, 제휴 문의를 보내 주세요.", alternates: { canonical: "/contact/" } };

export default function ContactPage() {
  return (
    <article className="space-y-5 px-5 py-6 leading-relaxed">
      <h1 className="text-[26px] font-black tracking-tight">문의하기</h1>
      <p className="text-[15px] text-muted">{SITE_NAME}에 대한 의견, 성분 정보 오류 제보, 제휴 문의를 보내 주세요.</p>

      <div className="rounded-2xl bg-surface-2 p-5">
        <p className="text-sm font-bold text-muted">이메일</p>
        {CONTACT_EMAIL ? (
          <a href={`mailto:${CONTACT_EMAIL}`} className="mt-1 block text-lg font-extrabold text-brand">
            {CONTACT_EMAIL}
          </a>
        ) : (
          <p className="mt-1 text-[15px]">문의 메일 주소를 준비하고 있어요.</p>
        )}
      </div>

      <section className="space-y-2">
        <h2 className="text-lg font-extrabold">이런 내용을 알려 주시면 좋아요</h2>
        <ul className="list-disc space-y-1 pl-5 text-[15px]">
          <li>성분표가 포장과 다른 상품 (상품 주소와 포장 사진을 함께 보내 주시면 빨리 고쳐요)</li>
          <li>추가됐으면 하는 사료·영양제</li>
          <li>사이트를 쓰면서 불편했던 점</li>
          <li>상품 이미지·정보에 대한 권리자의 삭제 요청</li>
        </ul>
      </section>

      <p className="text-sm text-muted">
        자주 묻는 비교 기준은 <Link href="/about/" className="font-bold text-ink underline">서비스 소개</Link>와{" "}
        <Link href="/guide/" className="font-bold text-ink underline">가이드</Link>에서 확인할 수 있어요.
      </p>
    </article>
  );
}
