import type { Metadata } from "next";
import { SITE_NAME } from "@/lib/format";

export const metadata: Metadata = { title: "서비스 소개" };

export default function AboutPage() {
  return (
    <article className="min-h-full space-y-4 bg-surface px-4 py-6 leading-relaxed">
      <h1 className="text-xl font-bold">{SITE_NAME} 소개</h1>
      <p>
        {SITE_NAME}는 강아지·고양이 사료와 영양제의 가격을 매일 기록해, 지금 가격이 평소보다 싼지 비싼지 알려 주는
        서비스입니다.
      </p>
      <h2 className="font-bold">이렇게 판정해요</h2>
      <ul className="list-disc pl-5 space-y-1">
        <li>최근 3개월 동안 기록된 가격의 최저가와 최고가 사이를 4등분합니다.</li>
        <li>현재가가 아래쪽 1/4 안에 있으면 “저점 도달”, 위쪽 1/4 안에 있으면 “고점”, 그 사이는 “평소 가격”입니다.</li>
        <li>기록이 14일 미만이거나 가격이 한 번도 바뀌지 않았으면 “가격 수집 중”으로 표시합니다.</li>
      </ul>
      <h2 className="font-bold">단위 가격</h2>
      <p>
        상품명에 적힌 용량으로 1kg당(1kg 미만은 100g당) 가격을 계산합니다. 여러 용량을 고르는 상품처럼 용량을 확실히
        알 수 없으면 표시하지 않습니다.
      </p>
      <h2 className="font-bold">알아 두세요</h2>
      <ul className="list-disc pl-5 space-y-1">
        <li>가격은 쇼핑몰의 공개 상품 정보를 하루 한 번 수집한 값입니다. 쿠폰, 회원 할인, 배송비는 반영되지 않습니다.</li>
        <li>{SITE_NAME}는 상품을 직접 판매하지 않습니다. 구매와 배송, 환불은 각 쇼핑몰에서 이루어집니다.</li>
        <li>제품 선택은 반려동물의 건강 상태에 따라 달라질 수 있으니 수의사와 상담하세요.</li>
      </ul>
    </article>
  );
}
