import type { Metadata } from "next";
// import { SizesClient } from "./SizesClient";
import { AdminShell } from "../AdminShell";

export const metadata: Metadata = {
  title: "용량 확인 (관리자)",
  robots: { index: false, follow: false },
};

// 2026-11-30 중단(메뉴에서 뺌): 쿠팡 상품 페이지를 직접 열어 확장 프로그램이 용량을 읽는 방식이라 쿠팡이 접속(IP)을 막을 위험이 있다.
// 용량은 용량이 적힌 쿠팡 옵션을 찾는 자동 작업(tools/fix_sizes.py)과 관리자 [총 중량 입력]으로 채운다.
// 화면 코드(SizesClient)는 남겨 두고, 다시 켜려면 아래를 <SizesClient /> 로 바꾸고 AdminShell 탭을 되살린다.
export default function SizesPage() {
  return (
    <AdminShell>
      <div className="px-5 py-6">
        <h1 className="text-[24px] font-black tracking-tight">용량 확인 (중단)</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          쿠팡 페이지를 직접 열면 쿠팡이 접속(IP)을 막을 수 있어서 쓰지 않아요. 용량은 자동 작업이 채우고, 필요하면 상품 관리의 [총 중량 입력]을 쓰세요.
        </p>
      </div>
    </AdminShell>
  );
}
