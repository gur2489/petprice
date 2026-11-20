/** 펫프라이스 로고: 발자국 + 가격 꼬리표 */
export function Logo({ size = "md" }: { size?: "md" | "lg" }) {
  const lg = size === "lg";
  return (
    <span className={`inline-flex items-center gap-1.5 font-black tracking-tight text-brand ${lg ? "text-4xl" : "text-xl"}`}>
      <svg viewBox="0 0 32 32" className={lg ? "h-10 w-10" : "h-6 w-6"} aria-hidden>
        <path d="M4 15.5 15.5 4H27a1 1 0 0 1 1 1v11.5L16.5 28a1.4 1.4 0 0 1-2 0L4 17.5a1.4 1.4 0 0 1 0-2Z" fill="currentColor" />
        <circle cx="22.5" cy="9.5" r="2" fill="white" />
        <ellipse cx="15" cy="18.6" rx="3.2" ry="2.6" fill="white" />
        <circle cx="11.4" cy="14.6" r="1.3" fill="white" />
        <circle cx="14.3" cy="12.6" r="1.3" fill="white" />
        <circle cx="17.6" cy="12.9" r="1.3" fill="white" />
        <circle cx="19.6" cy="15.6" r="1.3" fill="white" />
      </svg>
      펫프라이스
    </span>
  );
}
