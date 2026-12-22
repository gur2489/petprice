import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_EMAIL, SITE_NAME } from "@/lib/format";

export const metadata: Metadata = { alternates: { canonical: "/privacy/" }, title: "개인정보처리방침", description: "멍냥밥이 수집하는 정보와 목적, 보관 기간, 쿠키·광고, 가격 알림 수신에 대해 안내해요." };

const H = ({ children }: { children: React.ReactNode }) => <h2 className="pt-2 text-base font-extrabold">{children}</h2>;

export default function PrivacyPage() {
  return (
    <article className="min-h-full space-y-3 px-5 py-6 text-sm leading-relaxed">
      <h1 className="text-[24px] font-black">개인정보처리방침</h1>
      <p>
        {SITE_NAME}(이하 “사이트”)는 성분 비교·마이펫 추천을 로그인 없이 이용할 수 있습니다. 후기·커뮤니티에 글을 쓰려면 카카오 로그인이 필요하며, 이때 아래처럼
        최소한의 정보만 처리합니다.
      </p>

      <H>1. 수집하는 정보와 목적</H>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          <b>카카오 회원번호</b>: 로그인과 본인 확인, 글 작성자 구분. 카카오 닉네임·이메일·전화번호·프로필 사진은 받지 않습니다.
        </li>
        <li>
          <b>사이트 닉네임</b>: 처음 로그인할 때 무작위로 정해지며 직접 바꿀 수 있습니다. 내 글에 공개됩니다.
        </li>
        <li>
          <b>이용자가 쓴 후기·글·댓글·신고 내용</b>과 작성 시각, 후기에 함께 보이기로 한 반려동물 정보(종, 나이, 크기)
        </li>
        <li>
          <b>가격 알림 신청 정보</b>(로그인 시): 신청한 상품과 상품 이름, 알림 조건(평소보다 싸지면·목표 가격), 마지막으로 알림을 보낸 시각과 가격.
        </li>
        <li>
          <b>웹 푸시 구독 정보</b>: 알림을 켠 브라우저가 만든 알림 전달 주소와 암호화 키, 알림 수신 동의 시각. 전화번호·기기 고유번호는 받지 않습니다.
        </li>
        <li>
          <b>찜 목록</b>(로그인 시): 기기를 바꿔도 남도록 찜한 상품 목록을 계정에 저장합니다.
        </li>
        <li>
          <b>로그인 쿠키</b>: 로그인 상태 유지를 위한 서명된 쿠키(30일). 사이트는 이 쿠키로 다른 사이트에서의 활동을 추적하지 않습니다.
        </li>
      </ul>

      <H>2. 브라우저에만 저장하는 정보</H>
      <p>마이펫 정보, 최근 본 상품, 비교함은 이용자의 브라우저(localStorage)에만 저장되며 서버로 보내지 않습니다. 찜은 브라우저에 저장되고, 로그인한 경우에만 계정에도 저장됩니다. 브라우저 데이터를 지우면 브라우저에 저장된 것은 함께 지워집니다.</p>

      <H>3. 보관 기간과 파기</H>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          회원 탈퇴(<Link href="/community/" className="underline">커뮤니티</Link> → 탈퇴) 시 회원 정보와 이용자가 쓴 후기·글·댓글·신고 기록을 즉시 삭제합니다.
        </li>
        <li>탈퇴하지 않아도 이용자는 언제든 자신의 글을 지울 수 있습니다.</li>
        <li>
          가격 알림은 <Link href="/alerts/" className="underline">가격 알림</Link> 화면에서 상품별로 끄거나 모두 끌 수 있고, 끈 신청은 즉시 삭제합니다. ‘이 기기 알림 끄기’를
          누르면 그 기기의 구독 정보를 즉시 삭제합니다. 탈퇴 시 가격 알림·구독 정보·계정에 저장한 찜 목록도 함께 삭제합니다.
        </li>
        <li>푸시 서비스가 더 이상 없는 주소라고 알려 오거나 다섯 번 넘게 전달에 실패한 구독 정보는 자동으로 삭제합니다.</li>
        <li>카카오와의 연결은 카카오 계정 설정의 ‘연결된 서비스 관리’에서 끊을 수 있습니다.</li>
      </ul>

      <H>4. 처리 위탁과 저장 위치</H>
      <p>
        가격 알림은 GitHub(미국 GitHub, Inc.)의 서버에서 실행되는 발송 작업이 보내며, 알림은 이용자 브라우저의 푸시 서비스(Google, Apple, Mozilla 등)를 거쳐 전달됩니다.
        이때 알림 내용과 알림 전달 주소만 전달되고 카카오 회원번호·닉네임은 보내지 않습니다.
      </p>
      <p>
        사이트와 데이터는 Cloudflare(미국 Cloudflare, Inc.)의 서버에 저장·처리됩니다. 로그인은 카카오(주식회사 카카오)를 통해 이루어집니다. 방문 통계는 Google(미국 Google LLC)이
        처리합니다(6번 참고).
      </p>

      <H>5. 쿠키와 광고</H>
      <p>
        사이트는 Google AdSense 등 제3자 광고 서비스를 이용할 수 있습니다. Google을 포함한 제3자 광고 사업자는 쿠키를 사용해 이용자의 이 사이트 및 다른 사이트 방문
        기록을 바탕으로 광고를 게재할 수 있습니다. 이용자는{" "}
        <a className="underline" href="https://adssettings.google.com" target="_blank" rel="noopener noreferrer">
          Google 광고 설정
        </a>
        에서 맞춤 광고를 끌 수 있습니다.
      </p>

      <H>6. 방문 통계와 외부 링크</H>
      <p>
        사이트 개선을 위해 <b>Google 애널리틱스</b>(Google LLC)로 방문 통계를 수집합니다. 본 페이지, 머무른 시간, 기기·브라우저 종류, 대략적인 지역, 비교함 담기·쿠팡 링크 클릭 같은 이용
        기록이 쿠키(_ga 등, 최대 2년)와 함께 Google 서버(미국 등)로 전송됩니다. 이름·연락처·반려동물 이름·작성한 글은 보내지 않으며, 사이트는 이 통계로 개인을 식별하지 않습니다.
        수집을 원하지 않으면 브라우저에서 쿠키를 차단하거나{" "}
        <a className="underline" href="https://tools.google.com/dlpage/gaoptout" target="_blank" rel="noopener noreferrer">
          Google 애널리틱스 차단 부가기능
        </a>
        을 쓸 수 있습니다.
      </p>
      <p>상품의 쿠팡 링크는 외부 쇼핑몰로 이동하며, 그곳의 개인정보 처리는 해당 쇼핑몰 방침을 따릅니다.</p>

      <H>7. 가격 알림(광고성 정보) 수신</H>
      <ul className="list-disc space-y-1 pl-5">
        <li>가격 알림은 이용자가 직접 신청하고 수신에 동의한 경우에만 보냅니다. 알림 제목 앞에 ‘(광고)’를 표시합니다.</li>
        <li>밤 9시부터 다음 날 아침 8시까지는 보내지 않습니다.</li>
        <li>
          수신 거부: 알림의 ‘이 기기 알림 끄기’ 버튼(안드로이드·PC), <Link href="/alerts/" className="underline">가격 알림</Link> 화면, 또는 브라우저·휴대폰 설정에서 이 사이트
          알림을 끄면 됩니다. ‘이 기기 알림 끄기’는 로그인하지 않아도 됩니다.
        </li>
        <li>수신에 동의한 날로부터 2년마다 수신 동의 여부를 다시 확인합니다.</li>
      </ul>

      <H>8. 문의</H>
      <p>
        개인정보 관련 문의·삭제 요청: {CONTACT_EMAIL ? <a href={`mailto:${CONTACT_EMAIL}`} className="underline">{CONTACT_EMAIL}</a> : <Link href="/contact/" className="underline">문의하기</Link>}
      </p>
      <p className="text-muted">시행일: 2026년 12월 1일 (이전: 2026년 11월 24일, 11월 23일, 11월 20일)</p>
    </article>
  );
}
