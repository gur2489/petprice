import { coupangBanner } from "@/lib/coupang";

/** 쿠팡 파트너스 배너 (data/coupang.json의 banner). 설정이 없으면 아무것도 그리지 않는다. */
export function CoupangBanner() {
  const b = coupangBanner();
  if (!b) return null;
  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-6 flex justify-center overflow-hidden">
      <iframe
        src={b.src}
        width={b.width}
        height={b.height}
        frameBorder={0}
        scrolling="no"
        referrerPolicy="unsafe-url"
        title="쿠팡 파트너스 배너"
        className="max-w-full"
      />
    </div>
  );
}
