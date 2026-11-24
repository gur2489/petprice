"use client";

import { useEffect } from "react";
import { GA_ID, track } from "@/lib/analytics";

/**
 * 쿠팡으로 나가는 클릭을 상품 ID 와 함께 기록한다.
 * 링크마다 코드를 달지 않고 문서 전체에서 한 번에 잡는다. (파트너스 링크 끝부분 = 상품 ID)
 */
export function AnalyticsEvents() {
  useEffect(() => {
    if (!GA_ID) return;
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.(
        "a[href]",
      ) as HTMLAnchorElement | null;
      if (!a || !/coupang\.com/.test(a.hostname)) return;
      const id = a.pathname.match(/\/a\/(\w+)/)?.[1] ?? "";
      track("coupang_click", {
        product_id: id,
        link_type: id ? "product" : "other",
        page: location.pathname,
      });
    };
    document.addEventListener("click", onClick, { capture: true });
    return () =>
      document.removeEventListener("click", onClick, { capture: true });
  }, []);
  return null;
}
