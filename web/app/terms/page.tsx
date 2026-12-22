import type { Metadata } from "next";
import Link from "next/link";
import { SITE_NAME } from "@/lib/format";

export const metadata: Metadata = { alternates: { canonical: "/terms/" }, title: "이용약관·운영 정책", description: "멍냥밥 서비스 이용약관과 정보의 한계, 이용자 글 운영 정책, 회원 탈퇴를 안내해요." };

const H = ({ children }: { children: React.ReactNode }) => <h2 className="pt-2 text-base font-extrabold">{children}</h2>;

export default function TermsPage() {
  return (
    <article className="min-h-full space-y-3 px-5 py-6 text-sm leading-relaxed">
      <h1 className="text-[24px] font-black">이용약관 · 운영 정책</h1>

      <H>1. 서비스</H>
      <p>
        {SITE_NAME}은 반려동물 사료·영양제의 성분 정보를 정리해 비교하고, 반려인이 후기와 이야기를 나누는 공간입니다. 상품을 직접 판매하지 않으며, 쿠팡 링크는 쿠팡
        파트너스 링크입니다.
      </p>

      <H>2. 정보의 한계</H>
      <p>
        성분 정보는 제품 포장·판매 페이지의 성분표를 옮긴 것으로 실제 제품과 다를 수 있습니다. 추천·급여량·후기는 참고용이며 수의학적 진단이 아닙니다. 질병이 있거나
        증상이 있는 경우 반드시 수의사와 상담하세요.
      </p>

      <H>3. 이런 글은 쓸 수 없어요</H>
      <ul className="list-disc space-y-1 pl-5">
        <li>욕설, 비하, 다른 이용자를 공격하는 글</li>
        <li>광고, 홍보, 판매·구매 유도, 같은 내용 반복(도배)</li>
        <li>링크, 전화번호, 오픈채팅·메신저 아이디 등 외부 연락 유도</li>
        <li>본인이나 다른 사람의 개인정보(이름, 주소, 연락처 등)</li>
        <li>먹여 보지 않은 사료의 후기, 사실과 다른 정보, 대가를 받고 쓴 후기(대가를 받았다면 반드시 밝혀야 합니다)</li>
        <li>특정 제품을 근거 없이 위험하다고 단정하거나 질병 치료 효과를 주장하는 글</li>
        <li>법령이나 다른 사람의 권리를 침해하는 글</li>
      </ul>

      <H>4. 글 관리</H>
      <ul className="list-disc space-y-1 pl-5">
        <li>서로 다른 이용자 3명이 신고한 글은 자동으로 숨겨지고, 운영자가 확인합니다.</li>
        <li>운영자는 위 정책에 어긋나는 글을 알림 없이 숨기거나 지울 수 있고, 반복해서 어기는 계정은 이용을 제한할 수 있습니다.</li>
        <li>도배를 막기 위해 하루에 쓸 수 있는 글·댓글·후기 수에 제한이 있습니다.</li>
        <li>권리 침해 신고는 <Link href="/contact/" className="underline">문의하기</Link>로 보내 주세요.</li>
      </ul>

      <H>5. 이용자의 글</H>
      <p>
        이용자가 쓴 글의 권리는 이용자에게 있습니다. 사이트는 서비스 안에서 글을 보여 주고, 후기를 모아 통계(예: “잘 먹어요 75%”)로 보여 주는 데 사용합니다. 이용자는
        언제든 자기 글을 지우거나 탈퇴할 수 있습니다.
      </p>

      <H>6. 회원 탈퇴</H>
      <p>
        <Link href="/my-pet/" className="underline">마이펫</Link> 화면에서 탈퇴할 수 있으며, 탈퇴하면 회원 정보와 쓴 글이 모두 삭제됩니다. 자세한 내용은{" "}
        <Link href="/privacy/" className="underline">개인정보처리방침</Link>을 확인하세요.
      </p>
      <p className="text-muted">시행일: 2026년 11월 23일</p>
    </article>
  );
}
