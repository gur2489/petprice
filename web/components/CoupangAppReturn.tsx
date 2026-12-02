"use client";

// 쿠팡 앱으로 간 뒤 돌아오면 쿠팡 창을 자동으로 닫는 시험 (2026-12-02, 이 기기만)
// - 쿠팡 파트너스 링크는 그대로 쓴다 (쿠팡 웹페이지를 거쳐야 수수료가 기록된다)
// - 지금처럼 새 창으로 열되, 창을 닫을 수 있게 창 손잡이를 받아 둔다 (그래서 이 시험에서만 noopener 를 빼고 연다)
// - 누른 뒤 몇 초 안에 멍냥밥이 화면에서 사라졌다가(쿠팡 앱이 열림) 다시 보이면, 남아 있는 쿠팡 창을 닫는다
// - 쿠팡 앱이 없으면 멍냥밥이 가려지지 않으므로 쿠팡 웹 창은 그대로 둔다
// 아이폰(특히 홈 화면 앱)이 이 창 닫기를 허용하는지 확실하지 않아서, 무슨 일이 있었는지 기록을 남겨 관리자 화면에 보여 준다.
import { useEffect, useState } from "react";

const KEY = "petprice.appreturn";
const LOG = "petprice.appreturn.log";
const AWAY_WINDOW_MS = 6000; // 누른 뒤 이 시간 안에 가려져야 "앱으로 갔다"고 본다

function save(lines: string[]) {
  try {
    localStorage.setItem(LOG, JSON.stringify(lines.slice(-40)));
  } catch {
    /* 저장이 막힌 브라우저 */
  }
}

export function CoupangAppReturn() {
  useEffect(() => {
    try {
      if (localStorage.getItem(KEY) !== "on") return;
    } catch {
      return;
    }
    const standalone = matchMedia("(display-mode: standalone)").matches || !!(navigator as Navigator & { standalone?: boolean }).standalone;
    let win: Window | null = null;
    let t0 = 0;
    let away = false;
    let lines: string[] = [];
    const log = (s: string) => {
      if (!t0) return;
      lines.push(`${((performance.now() - t0) / 1000).toFixed(1)}초 ${s}`);
      save(lines);
    };

    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || !/(^|\.)coupang\.com$/.test(a.hostname) || e.defaultPrevented) return;
      e.preventDefault();
      t0 = performance.now();
      away = false;
      lines = [`${new Date().toLocaleTimeString("ko-KR")} 쿠팡 링크 누름 (${standalone ? "홈 화면 앱" : "브라우저"})`];
      win = window.open(a.href, "_blank");
      log(win ? "새 창 열림 (닫기 손잡이 받음)" : "새 창 손잡이 없음 → 닫기 불가");
      save(lines);
      startWatch();
    };
    const tryClose = (why: string) => {
      const w = win;
      if (!w) return;
      win = null;
      try {
        if (w.closed) {
          log(`${why}: 쿠팡 창이 이미 닫혀 있음 (직접 닫은 것)`);
          return;
        }
        w.close();
        log(`${why}: 쿠팡 창 닫기 시도`);
      } catch (err) {
        log(`닫기 오류: ${String(err).slice(0, 80)}`);
        return;
      }
      setTimeout(() => {
        try {
          log(w.closed ? "쿠팡 창 닫힘 ✅" : "쿠팡 창이 아직 열려 있음 ❌");
        } catch {
          log("닫혔는지 확인 불가");
        }
      }, 500);
    };
    // 2차 시험: 홈 화면 앱에서는 쿠팡 창이 멍냥밥을 덮어 '다시 보임'이 X를 누른 뒤에야 온다(1차 기록).
    // 그래서 가려진 동안에도 0.5초마다 시계를 돌려, 앱으로 넘어가 멈췄던 시계가 다시 돌기 시작하면(3초 넘게 건너뜀) 그때 닫아 본다.
    let watch: ReturnType<typeof setInterval> | undefined;
    let ticks = 0;
    const startWatch = () => {
      clearInterval(watch);
      ticks = 0;
      let last = performance.now();
      watch = setInterval(() => {
        const now = performance.now();
        const gap = now - last;
        last = now;
        ticks++;
        if (ticks === 4) log(`가려진 동안 시계 도는 중 (${document.visibilityState})`);
        if (gap > 1500 && gap <= 3000) log(`시계가 ${(gap / 1000).toFixed(1)}초 늦게 돎`);
        if (gap > 3000) {
          log(`시계가 ${(gap / 1000).toFixed(1)}초 멈췄다 다시 돎 (앱 다녀옴)`);
          if (away) tryClose("앱에서 돌아옴");
        }
        if (!win || now - t0 > 10 * 60 * 1000) {
          clearInterval(watch);
          log("시계 멈춤");
        }
      }, 500);
    };
    const onVis = () => {
      if (!t0) return;
      const dt = performance.now() - t0;
      if (document.visibilityState === "hidden") {
        log("멍냥밥 가려짐");
        if (dt < AWAY_WINDOW_MS) away = true;
        return;
      }
      log("멍냥밥 다시 보임");
      if (away) tryClose("다시 보임");
      away = false;
    };
    const onBlur = () => log("포커스 잃음");
    const onFocus = () => log("포커스 돌아옴");
    const onShow = (e: PageTransitionEvent) => log(`pageshow${e.persisted ? " (저장된 화면)" : ""}`);

    document.addEventListener("click", onClick, { capture: true });
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    window.addEventListener("pageshow", onShow);
    return () => {
      clearInterval(watch);
      document.removeEventListener("click", onClick, { capture: true });
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("pageshow", onShow);
    };
  }, []);
  return null;
}

/** 관리자 화면: 이 기기에서만 시험 켜고 끄기 + 마지막 시험 기록 */
export function CoupangAppReturnToggle() {
  const [on, setOn] = useState<boolean | null>(null);
  const [lines, setLines] = useState<string[]>([]);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- 브라우저 저장값
      setOn(localStorage.getItem(KEY) === "on");
      setLines(JSON.parse(localStorage.getItem(LOG) || "[]"));
    } catch {
      setOn(false);
    }
  }, []);
  if (on === null) return null;
  return (
    <div className="rounded-2xl bg-surface-2 p-4 text-sm">
      <p className="font-extrabold">쿠팡 앱 다녀오면 쿠팡 창 닫기 시험 (이 기기만)</p>
      <p className="mt-1 text-[13px] text-muted">
        지금: {on ? "켜짐" : "꺼짐 (기본)"}. 켠 뒤 상품 페이지에서 쿠팡 버튼 → 쿠팡 앱 → 다시 멍냥밥으로 돌아와 보세요. 그다음 이 화면에서 기록을 확인해요.
      </p>
      <div className="mt-2 flex gap-2">
        <button
          onClick={() => {
            try {
              if (on) localStorage.removeItem(KEY);
              else localStorage.setItem(KEY, "on");
            } catch {
              /* 저장이 막힌 브라우저 */
            }
            location.reload();
          }}
          className="rounded-xl bg-ink px-4 py-2 text-[13px] font-bold text-bg"
        >
          {on ? "시험 끄기" : "시험 켜기"}
        </button>
        {lines.length > 0 && (
          <button
            onClick={() => {
              try {
                localStorage.removeItem(LOG);
              } catch {
                /* 무시 */
              }
              setLines([]);
            }}
            className="rounded-xl bg-surface px-4 py-2 text-[13px] font-bold"
          >
            기록 지우기
          </button>
        )}
      </div>
      {lines.length > 0 && (
        <pre className="mt-3 whitespace-pre-wrap rounded-xl bg-surface p-3 text-[12px] leading-relaxed">{lines.join("\n")}</pre>
      )}
    </div>
  );
}
