// 상품 썸네일. 이미지 주소가 있으면 그 이미지를, 없으면 분류·브랜드로 만든 그래픽을 보여 준다.
import type { CategoryKey } from "@/lib/data";

const PALETTES = [
  ["#ffe8dc", "#ff8a5c"],
  ["#e3f4ee", "#2fa67a"],
  ["#e6eefc", "#4f7fe0"],
  ["#f6e9fb", "#a35dc8"],
  ["#fff4d6", "#d99a00"],
  ["#e5f5f9", "#2b9bb8"],
];

function hash(s: string): number {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

type Props = {
  image: string | null;
  alt: string;
  brand: string | null;
  category: CategoryKey;
  size: "sm" | "md" | "lg";
};

/**
 * 이미지 서버가 지원하는 크기로 바꿔 요청한다.
 * - 쿠팡: .../thumbnails/remote/212x212ex/...  (230, 492 사용)
 * - 어바웃펫: ...?type=f&w=288&h=288...  (150·288·500만 허용)
 */
function sized(image: string, size: Props["size"]): string {
  const lg = size === "lg";
  return image
    .replace(/\/thumbnails\/remote\/\d+x\d+ex\//, `/thumbnails/remote/${lg ? "492x492ex" : "230x230ex"}/`)
    .replace(/([?&])w=\d+&h=\d+/, `$1w=${lg ? 500 : 288}&h=${lg ? 500 : 288}`);
}

export function Thumb({ image, alt, brand, category, size }: Props) {
  const radius = size === "lg" ? "rounded-none sm:rounded-2xl" : size === "sm" ? "rounded-lg" : "rounded-xl";
  if (image) {
    image = sized(image, size);
    return (
      <div className={`relative w-full aspect-square overflow-hidden bg-white ${radius}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- 정적 사이트라 원본 썸네일을 그대로 쓴다 */}
        <img
          src={image}
          alt={alt}
          loading={size === "lg" ? "eager" : "lazy"}
          referrerPolicy="no-referrer"
          className="h-full w-full object-contain"
        />
        <div className={`pointer-events-none absolute inset-0 ring-1 ring-inset ring-black/5 ${radius}`} />
      </div>
    );
  }
  const [bg, fg] = PALETTES[hash(brand ?? category) % PALETTES.length];
  const icon = category.endsWith("food") ? (category.startsWith("dog") ? "🐶" : "🐱") : "💊";
  return (
    <div
      aria-hidden
      className={`relative flex w-full aspect-square flex-col items-center justify-center gap-1 overflow-hidden ${radius}`}
      style={{ background: bg }}
    >
      <span className={size === "lg" ? "text-7xl" : size === "sm" ? "text-2xl" : "text-5xl"}>{icon}</span>
      {size !== "sm" && (
        <span className="max-w-[85%] truncate text-sm font-extrabold" style={{ color: fg }}>
          {brand}
        </span>
      )}
    </div>
  );
}
