import type { Metadata } from "next";
// import { PricesClient } from "./PricesClient";
import { AdminShell } from "../AdminShell";

export const metadata: Metadata = {
  title: "가격 확인 (관리자)",
  robots: { index: false, follow: false },
};

// 2026-11-28 중단: 쿠팡 API(검색 1분 50회)로 모든 상품 가격을 매일 확인할 수 있게 됐고,
// 쿠팡 페이지를 여러 개 여는 것은 천천히 해도 쿠팡이 IP를 막아서 (11-27·28 두 번) 직접 가격 확인은 쓰지 않는다.
// 화면 코드(PricesClient)는 남겨 두고, 다시 켜려면 아래를 <PricesClient /> 로 바꾸고 AdminShell 탭을 되살린다.
export default function PricesPage() {
  return (
    <AdminShell>
      <div className="px-5 py-6">
        <h1 className="text-[24px] font-black tracking-tight">가격 확인 (중단)</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          가격은 매일 아침 쿠팡 API가 모든 상품을 자동으로 확인해요. 쿠팡 페이지를 여러 개 열면 쿠팡이 접속(IP)을 막아서, 직접 가격 확인은 쓰지 않아요.
        </p>
      </div>
    </AdminShell>
  );
}
