"use client";

// 아이폰: 쿠팡 앱에 다녀오면 남아 있는 쿠팡 창을 닫아 멍냥밥 상품 페이지로 돌려보낸다 (2026-12-02)
//
// 왜: 쿠팡 파트너스 링크는 쿠팡 웹페이지를 거쳐야 수수료가 기록되고, 그 웹페이지가 쿠팡 앱을 연다.
//     아이폰에서는 그 쿠팡 웹 창이 멍냥밥 위(홈 화면 앱) 또는 새 탭(사파리)에 남아, 돌아오면 X를 눌러야 했다.
// 어떻게: 지금처럼 새 창으로 열되 창 손잡이를 받아 둔다(그래서 여기서는 noopener 없이 연다).
//     쿠팡 앱이 열리면 아이폰이 멍냥밥을 멈춘다. 0.5초마다 도는 시계가 3초 넘게 건너뛰면 "앱에 다녀왔다"고 보고 쿠팡 창을 닫는다.
// 사용자 기기 시험(2026-12-02, 홈 화면 앱·사파리)에서 25~29초 다녀왔을 때 둘 다 닫힘 확인.
//     5초쯤 짧게 다녀오면 아이폰이 그동안 멍냥밥을 거의 멈추지 않아(1.6초) 알아채지 못한다 → 그때는 예전처럼 X.
// 지키는 것
//   - 쿠팡 파트너스 링크는 그대로 쓴다 (바꾸면 수수료가 기록되지 않는다). 창은 앱이 열린 뒤에만 닫는다
//   - 쿠팡 앱이 없어서 쿠팡 웹으로 쇼핑하는 사람의 창을 잘못 닫지 않게: 누른 뒤 1분 안에 시작된 멈춤만, 감시는 3분까지만
//   - 안드로이드·크롬은 이미 돌아오면 멍냥밥이 보여서 건드리지 않는다. 카톡·네이버 등 앱 안 브라우저도 제외 (동작이 달라 확인 못 함)
import { useEffect } from "react";
import { track } from "@/lib/analytics";

const TICK_MS = 500;
const AWAY_MS = 3000; // 이만큼 넘게 멈췄으면 앱에 다녀온 것
const START_WITHIN_MS = 60_000; // 누른 뒤 이 안에 멈추기 시작했어야 한다 (사파리 확인 창을 누르는 시간 포함)
const WATCH_MS = 3 * 60_000;

function isIosSafariOrHomeApp() {
  const ua = navigator.userAgent;
  return /iPhone|iPod/.test(ua) && !/CriOS|FxiOS|EdgiOS|KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\/|DaumApps|Whale/i.test(ua);
}

export function CoupangAppReturn() {
  useEffect(() => {
    if (!isIosSafariOrHomeApp()) return;
    try {
      // 시험 때 쓰던 이 기기 저장값 정리
      localStorage.removeItem("petprice.appreturn");
      localStorage.removeItem("petprice.appreturn.log");
    } catch {
      /* 무시 */
    }
    let timer: ReturnType<typeof setInterval> | undefined;

    const watch = (win: Window) => {
      clearInterval(timer);
      const t0 = performance.now();
      let last = t0;
      timer = setInterval(() => {
        const now = performance.now();
        const gap = now - last;
        last = now;
        if (win.closed || now - t0 > WATCH_MS) {
          clearInterval(timer);
          return;
        }
        if (gap > AWAY_MS && now - gap - t0 < START_WITHIN_MS) {
          clearInterval(timer);
          try {
            win.close();
            track("coupang_app_return", { away_s: Math.round(gap / 1000) });
          } catch {
            /* 닫지 못하면 예전처럼 X */
          }
        }
      }, TICK_MS);
    };

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target !== "_blank" || !/(^|\.)coupang\.com$/.test(a.hostname)) return;
      e.preventDefault();
      const win = window.open(a.href, "_blank");
      if (win) watch(win);
      else location.href = a.href; // 새 창이 막히면 그냥 이동 (쿠팡에는 가야 한다)
    };

    document.addEventListener("click", onClick, { capture: true });
    return () => {
      clearInterval(timer);
      document.removeEventListener("click", onClick, { capture: true });
    };
  }, []);
  return null;
}
