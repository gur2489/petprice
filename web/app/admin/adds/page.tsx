import type { Metadata } from "next";
// import { AddsClient } from "./AddsClient";
import { AdminShell } from "../AdminShell";

export const metadata: Metadata = {
  title: "상품 추가 (관리자)",
  robots: { index: false, follow: false },
};

// 2026-11-30 중단(메뉴에서 뺌): 쿠팡 검색·상품 페이지를 직접 여는 방식이라 쿠팡이 접속(IP)을 막을 위험이 있다.
// 상품은 자동 등록(tools/coupang_add.py, coupang_discover.py)이 상한 1,000개까지 채운다.
// 화면 코드(AddsClient)는 남겨 두고, 다시 켜려면 아래를 <AddsClient /> 로 바꾸고 AdminShell 탭을 되살린다.
export default function AddsPage() {
  return (
    <AdminShell>
      <div className="px-5 py-6">
        <h1 className="text-[24px] font-black tracking-tight">상품 추가 (중단)</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          쿠팡 페이지를 직접 열면 쿠팡이 접속(IP)을 막을 수 있어서 쓰지 않아요. 상품은 매일 자동 등록이 채워요.
        </p>
      </div>
    </AdminShell>
  );
}
