/** /search/?q=... 로 보내는 검색 상자 (JS 없이도 동작) */
export function SearchBox({ size = "md", placeholder = "사료·영양제 이름이나 브랜드 검색" }: { size?: "md" | "lg"; placeholder?: string }) {
  const lg = size === "lg";
  return (
    <form action="/search/" method="get" className="relative">
      <input
        name="q"
        placeholder={placeholder}
        className={`w-full rounded-full bg-surface outline-none focus:ring-2 focus:ring-brand ${
          lg ? "border-2 border-brand py-4 pl-6 pr-16 text-lg" : "bg-surface-2 py-2.5 pl-4 pr-11 text-sm"
        }`}
      />
      <button
        aria-label="검색"
        className={`absolute right-1 top-1/2 -translate-y-1/2 rounded-full flex items-center justify-center ${
          lg ? "h-12 w-12 bg-brand text-white" : "h-9 w-9 text-ink"
        }`}
      >
        <svg viewBox="0 0 24 24" className={lg ? "h-6 w-6" : "h-5 w-5"} fill="none" stroke="currentColor" strokeWidth="2.4">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" strokeLinecap="round" />
        </svg>
      </button>
    </form>
  );
}
