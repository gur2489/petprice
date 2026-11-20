// 쇼핑몰 이미지를 복제하지 않기 위해, 브랜드 이름 첫 글자로 만든 자리표시 썸네일을 쓴다.
const COLORS = ["#f4a261", "#2a9d8f", "#e76f51", "#6d597a", "#457b9d", "#e9c46a", "#8ab17d", "#b56576"];

function hash(s: string): number {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

export function Thumb({ brand, title, size }: { brand: string | null; title: string; size: "sm" | "lg" }) {
  const label = (brand ?? title).replace(/\[[^\]]*\]/g, "").trim().slice(0, 2);
  const color = COLORS[hash(brand ?? title) % COLORS.length];
  const box = size === "sm" ? "w-16 h-16 text-lg rounded-lg" : "w-full aspect-square max-w-60 text-5xl rounded-2xl";
  return (
    <div
      aria-hidden
      className={`${box} shrink-0 flex items-center justify-center font-bold text-white`}
      style={{ background: color }}
    >
      {label}
    </div>
  );
}
