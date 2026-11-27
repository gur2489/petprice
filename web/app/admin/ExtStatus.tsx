"use client";

import { useEffect, useState } from "react";

export const NEED = "2.4.0";

/** "2.0.0" < "2.1.0" 비교 */
export const older = (a: string, b: string) => {
  const x = a.split(".").map(Number);
  const y = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) < (y[i] ?? 0);
  return false;
};

/**
 * 멍냥밥 확장 프로그램이 이 화면에서 켜져 있는지 확인한다 (확장 프로그램 admin.js 가 <html data-mnbap-ext="버전"> 을 남긴다).
 * 없거나 오래된 버전이면 [쿠팡에서 열기]가 뒤쪽 탭이 아니라 새 탭으로 넘어가고 값도 저장되지 않으므로 안내한다.
 */
export function ExtStatus() {
  const [ver, setVer] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    // 확장 프로그램 스크립트는 화면이 다 그려진 뒤에 붙을 수 있어 잠시 기다린다
    let n = 0;
    const t = setInterval(() => {
      const v = document.documentElement.getAttribute("data-mnbap-ext");
      if (v || ++n > 10) {
        setVer(v);
        clearInterval(t);
      }
    }, 200);
    return () => clearInterval(t);
  }, []);
  if (ver === undefined || (ver && !older(ver, NEED))) return null;
  return (
    <div className="mt-3 rounded-2xl bg-[#fdecea] p-3.5 text-[13px] leading-relaxed text-[#c0392b]">
      <b>{ver ? `확장 프로그램이 이전 버전(${ver})이에요.` : "멍냥밥 확장 프로그램이 이 화면에서 켜져 있지 않아요."}</b>
      <br />
      이대로 [쿠팡에서 열기]를 누르면 쿠팡 탭으로 화면이 넘어가고 값이 저장되지 않아요.
      <br />
      <code>chrome://extensions</code> (엣지는 <code>edge://extensions</code>)에서 멍냥밥 확장 프로그램의 새로고침(↻)을 누른 뒤, 이 화면도 새로고침(F5)해 주세요. 필요한 버전: {NEED} 이상
    </div>
  );
}
