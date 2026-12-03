"use client";

// 관리자에게만: 성분이 상세 이미지에만 있는 새 사료가 쌓이면 오른쪽 아래에 알린다 (2026-12-03)
// 자동 API 읽기는 비용 때문에 껐고, 쌓이면 관리자가 Claude Code 세션에 "이미지 성분 읽어줘"라고 요청한다.
// 숫자는 빌드할 때 data/ 에서 센다(매일 수집·성분 채우기 뒤 배포). 닫으면 같은 숫자 동안은 다시 띄우지 않는다.
import { useEffect, useState } from "react";
import { useMe } from "@/lib/community";

const ASK_AT = 10; // tools/report_mail.py IMAGE_ASK_AT 과 같게
const KEY = "petprice.imgNoticeClosed";

export function AdminImageNotice({ count }: { count: number }) {
  const { me } = useMe();
  const [closed, setClosed] = useState<number | null>(null);
  useEffect(() => {
    try {
      setClosed(Number(localStorage.getItem(KEY) ?? -1));
    } catch {
      setClosed(-1);
    }
  }, []);
  if (me?.role !== "admin" || count < ASK_AT || closed === null || closed === count) return null;
  const close = () => {
    setClosed(count);
    try {
      localStorage.setItem(KEY, String(count));
    } catch {
      /* 저장이 막혀 있으면 이번 화면에서만 닫힌다 */
    }
  };
  return (
    <div role="status" className="fixed bottom-24 right-4 z-40 w-72 rounded-2xl border border-line bg-bg p-4 text-[13px] text-ink shadow-lg">
      <p className="font-bold">이미지 성분 {count}개 대기</p>
      <p className="mt-1 text-muted">
        성분이 상세 이미지에만 있는 새 사료가 쌓였어요. Claude Code에 <b>&ldquo;이미지 성분 읽어줘&rdquo;</b>라고 요청하세요.
      </p>
      <button type="button" onClick={close} className="mt-3 w-full rounded-xl bg-surface-2 py-2 font-bold">
        닫기
      </button>
    </div>
  );
}
