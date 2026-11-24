import { sendGAEvent } from "@next/third-parties/google";

/** 구글 애널리틱스 측정 ID. 저장소 변수 GA_ID 를 넣고 빌드했을 때만 켜진다. */
export const GA_ID = process.env.NEXT_PUBLIC_GA_ID || "";

/**
 * 사용자 행동 이벤트. GA 가 꺼져 있으면 아무것도 하지 않는다.
 * 개인 정보(닉네임, 반려동물 이름, 입력한 글)는 절대 넣지 않는다.
 */
export function track(
  name: string,
  params: Record<string, string | number | boolean> = {},
) {
  if (!GA_ID || typeof window === "undefined") return;
  try {
    sendGAEvent("event", name, params);
  } catch {
    /* 광고 차단기 등으로 막혀도 사이트 동작에는 영향 없음 */
  }
}
