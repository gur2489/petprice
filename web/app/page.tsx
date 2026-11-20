import Link from "next/link";
import { coupangCategoryLink } from "@/lib/coupang";
import { CATEGORIES, getCategoryProducts, getProducts, ingredientCoverage, type CategoryKey } from "@/lib/data";
import { ProductList } from "@/components/ProductRow";
import { CompareBoard } from "@/components/CompareBoard";
import { HeroCarousel, type Slide } from "@/components/HeroCarousel";

const MENU = [
  { href: "/c/dog-food/", label: "강아지 사료", icon: "🐶", bg: "#fff1e8" },
  { href: "/c/dog-supplement/", label: "강아지 영양제", icon: "🦴", bg: "#fff7da" },
  { href: "/c/cat-food/", label: "고양이 사료", icon: "🐱", bg: "#e9f6f1" },
  { href: "/c/cat-supplement/", label: "고양이 영양제", icon: "🐟", bg: "#e8f0fd" },
  { href: "/c/dog-food/s/protein/", label: "고단백 사료", icon: "🥩", bg: "#ffecec" },
  { href: "/c/dog-food/s/low-fat/", label: "저지방 사료", icon: "🥗", bg: "#e9f6f1" },
  { href: "/search/", label: "상품 검색", icon: "🔍", bg: "#eef0f3" },
  { href: "/compare/", label: "성분 비교", icon: "⚖️", bg: "#f3ecfb" },
];

export default function Home() {
  const total = getProducts().length;
  const cov = ingredientCoverage();

  const slides: Slide[] = [
    {
      href: "/c/dog-food/",
      eyebrow: "쿠팡 사료·영양제",
      title: "우리 아이 사료,\n성분부터 비교해요",
      sub: "단백질·지방·탄수화물과 주원료를 한눈에",
      bg: "linear-gradient(135deg,#ff6b3d,#ff9a5a)",
      emoji: "🐶",
    },
    {
      href: "/about/",
      eyebrow: "수분 제외 기준으로 공정하게",
      title: "건사료·습식도\n같은 기준으로",
      sub: "수분을 뺀 함량으로 바꿔서 비교해요",
      bg: "linear-gradient(135deg,#12a37a,#5ccfa6)",
      emoji: "💧",
    },
    {
      href: "/compare/",
      eyebrow: "최대 4개까지",
      title: "고민되는 사료,\n나란히 비교하기",
      sub: "상품 페이지에서 비교함에 담아 보세요",
      bg: "linear-gradient(135deg,#9b51e0,#c084fc)",
      emoji: "⚖️",
    },
  ];

  const sections = (Object.keys(CATEGORIES) as CategoryKey[])
    .map((key) => ({ key, items: getCategoryProducts(key).slice(0, 6) }))
    .filter((s) => s.items.length > 0);

  return (
    <div className="space-y-2">
      <HeroCarousel slides={slides} />

      <section className="grid grid-cols-4 gap-y-5 bg-surface px-3 py-6">
        {MENU.map((m) => (
          <Link key={m.label} href={m.href} className="flex flex-col items-center gap-1.5 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl text-[28px]" style={{ background: m.bg }}>
              {m.icon}
            </span>
            <span className="text-xs font-medium">{m.label}</span>
          </Link>
        ))}
      </section>

      <div className="space-y-4 px-4 py-4">
        <CompareBoard />
        {sections.map(({ key, items }) => (
          <section key={key}>
            <div className="flex items-end justify-between">
              <h2 className="text-lg font-extrabold">{CATEGORIES[key].name}</h2>
              <Link href={`/c/${key}/`} className="text-sm text-muted hover:text-ink">
                전체보기 ›
              </Link>
            </div>
            <p className="mb-2 text-xs text-muted">⇄ 비교담기를 누르면 위에서 바로 성분을 비교할 수 있어요</p>
            <ProductList products={items} />
          </section>
        ))}
      </div>

      <section className="bg-surface px-4 py-5">
        <h2 className="text-lg font-extrabold">쿠팡에서 둘러보기</h2>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {(Object.keys(CATEGORIES) as CategoryKey[]).map((key) => {
            const href = coupangCategoryLink(key);
            return href ? (
              <a
                key={key}
                href={href}
                target="_blank"
                rel="sponsored nofollow noopener"
                className="flex items-center justify-between rounded-xl bg-[#e52528] px-3.5 py-3 text-sm font-bold text-white"
              >
                {CATEGORIES[key].name}
                <span aria-hidden>›</span>
              </a>
            ) : null;
          })}
        </div>
        <p className="mt-2 text-[11px] text-muted">쿠팡 파트너스 링크입니다.</p>
      </section>

      <section className="bg-surface px-4 py-6">
        <h2 className="text-lg font-extrabold">성분표, 이렇게 보세요</h2>
        <ol className="mt-4 space-y-3">
          {[
            ["💧", "수분 제외 함량으로 비교", "건사료는 수분이 10% 안팎, 습식은 75% 이상이라 표기 함량을 그대로 비교하면 안 돼요. 펫프라이스는 수분을 뺀 값으로 비교해요."],
            ["🥇", "원료는 많이 들어간 순서", "원료 목록의 앞쪽 다섯 가지가 사료의 성격을 결정해요. 주원료 TOP 5를 확인하세요."],
            ["⚖️", "나란히 비교하기", "고민되는 사료를 비교함에 담으면 단백질·지방·탄수화물과 주원료를 한 표로 볼 수 있어요."],
          ].map(([icon, t, d]) => (
            <li key={t} className="flex gap-3 rounded-2xl bg-surface-2 p-4">
              <span className="text-2xl">{icon}</span>
              <div>
                <p className="font-bold">{t}</p>
                <p className="text-sm text-muted">{d}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-xs text-muted">
          상품 {total.toLocaleString()}개 · 성분표 정리 완료 {cov.with.toLocaleString()}개
        </p>
      </section>
    </div>
  );
}
