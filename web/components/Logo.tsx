import { SITE_NAME } from "@/lib/format";

/** 로고 마크: 발자국 + 밥그릇 (app/icon.svg 와 같은 모양) */
export function LogoMark({ className = "", hole = "#fff" }: { className?: string; hole?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <g fill="currentColor">
        <path d="M3.5 15.2h25a1.2 1.2 0 0 1 1.2 1.3C29 23.3 23.4 28 16 28S3 23.3 2.3 16.5a1.2 1.2 0 0 1 1.2-1.3Z" />
        <circle cx="10" cy="6.6" r="1.7" />
        <circle cx="13.8" cy="4.6" r="1.7" />
        <circle cx="18.2" cy="4.6" r="1.7" />
        <circle cx="22" cy="6.6" r="1.7" />
        <ellipse cx="16" cy="10.4" rx="4.2" ry="3.2" />
      </g>
      <g fill={hole}>
        <circle cx="11" cy="20.5" r="1.6" />
        <circle cx="16" cy="21.8" r="1.6" />
        <circle cx="21" cy="20.5" r="1.6" />
      </g>
    </svg>
  );
}

export function Logo({ size = "md" }: { size?: "md" | "lg" }) {
  const lg = size === "lg";
  return (
    <span className={`inline-flex items-center font-black tracking-tight text-brand ${lg ? "gap-2 text-[30px]" : "gap-1.5 text-[23px]"}`}>
      <LogoMark className={lg ? "h-9 w-9" : "h-7 w-7"} />
      {SITE_NAME}
    </span>
  );
}
