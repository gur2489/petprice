import type { Metadata } from "next";
import { SITE_NAME } from "@/lib/format";
import { hasAnyPrice } from "@/lib/prices";

export const metadata: Metadata = { alternates: { canonical: "/about/" }, title: "서비스 소개", description: "멍냥밥이 사료 성분을 어디서 가져오고, 수분을 뺀 같은 기준으로 어떻게 비교하는지 소개해요." };

export default function AboutPage() {
  return (
    <article className="min-h-full space-y-4 bg-surface px-4 py-6 leading-relaxed">
      <h1 className="text-xl font-bold">{SITE_NAME} 소개</h1>
      <p>
        {SITE_NAME}은 강아지·고양이 사료와 영양제의 영양 성분과 원료 구성을 한눈에 보고, 여러 제품을 나란히 비교할 수
        있게 정리한 서비스입니다.
      </p>
      <h2 className="font-bold">수분 제외 함량으로 비교해요</h2>
      <p>
        사료 포장에 적힌 성분 함량(제품 표기 함량)은 수분이 포함된 값이라, 수분이 많은 습식 사료는 단백질 함량이 낮아
        보여요. {SITE_NAME}은 수분을 뺀 함량으로 바꿔서 같은 기준으로 비교합니다. 성분표에 수분 제외 값이 없으면 표기
        함량과 수분으로 계산하고, 탄수화물은 100%에서 단백질·지방·섬유·회분을 빼서 추정합니다.
      </p>
      <h2 className="font-bold">그레인프리 표시</h2>
      <p>원료 목록에 쌀·밀·옥수수·보리·귀리 같은 곡물이 없으면 그레인프리로 표시합니다. 원료 목록만 보고 추정한 값이에요.</p>
      <h2 className="font-bold">알아 두세요</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>성분 정보는 제품 상세페이지의 성분표를 옮겨 적은 것입니다. 제품 리뉴얼에 따라 실제 포장과 다를 수 있어요.</li>
        <li>{SITE_NAME}은 상품을 직접 판매하지 않습니다.</li>
        <li>성분이 좋고 나쁨은 반려동물의 나이와 건강 상태에 따라 다릅니다. 사료 선택은 수의사와 상담하세요.</li>
        <li>상품은 모두 쿠팡 상품이며, 쿠팡 링크는 쿠팡 파트너스 링크입니다. {hasAnyPrice() ? "가격은 쿠팡 파트너스 API로 하루 한 번 기록하며, 실제 판매 가격과 다를 수 있습니다." : "쿠팡 가격 변동 추적 기능은 준비 중입니다."}</li>
      </ul>
    </article>
  );
}
