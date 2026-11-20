import Link from "next/link";
import { coupangCategoryLink } from "@/lib/coupang";
import {
  CATEGORIES,
  NOT_FOR_PICKS,
  byPopularity,
  getCategoryProducts,
  getProducts,
  lastUpdated,
  type CategoryKey,
  type Product,
} from "@/lib/data";
import { shortDate } from "@/lib/format";
import { ProductRail } from "@/components/ProductCard";
import { HeroCarousel, type Slide } from "@/components/HeroCarousel";

const MENU = [
  { href: "/c/dog-food/", label: "강아지 사료", icon: "🐶", bg: "#fff1e8" },
  { href: "/c/dog-supplement/", label: "강아지 영양제", icon: "🦴", bg: "#fff7da" },
  { href: "/c/cat-food/", label: "고양이 사료", icon: "🐱", bg: "#e9f6f1" },
  { href: "/c/cat-supplement/", label: "고양이 영양제", icon: "🐟", bg: "#e8f0fd" },
  { href: "/c/dog-food/s/unit/", label: "kg당 최저가", icon: "⚖️", bg: "#f3ecfb" },
  { href: "/c/dog-food/s/discount/", label: "할인 TOP", icon: "🏷️", bg: "#ffecec" },
  { href: "/search/", label: "상품 검색", icon: "🔍", bg: "#eef0f3" },
  { href: "/about/", label: "판정 기준", icon: "📈", bg: "#e6f6fa" },
];

function Section({ title, sub, href, children }: { title: string; sub?: string; href?: string; children: React.ReactNode }) {
  return (
    <section className="bg-surface px-4 py-6">
      <div className="mb-4 flex items-end justify-between">
        <div>
          <h2 className="text-lg font-extrabold">{title}</h2>
          {sub && <p className="text-sm text-muted">{sub}</p>}
        </div>
        {href && (
          <Link href={href} className="text-sm text-muted hover:text-ink">
            전체보기 ›
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

const pickable = (p: Product) =>
  !p.stats.current.soldOut && p.stats.current.price >= 5000 && !NOT_FOR_PICKS.test(p.title);

function popular(category: CategoryKey, n: number) {
  return getCategoryProducts(category).filter(pickable).slice(0, n);
}

export default function Home() {
  const products = getProducts();
  const inStock = products.filter(pickable);
  const lows = inStock.filter((p) => p.stats.verdict === "low").sort(byPopularity).slice(0, 10);
  const deals = inStock
    .filter((p) => p.discount >= 20 && (p.reviewCount ?? 0) >= 10)
    .sort((a, b) => b.discount - a.discount || byPopularity(a, b))
    .slice(0, 12);

  const coupangLinks = (Object.keys(CATEGORIES) as CategoryKey[])
    .map((key) => ({ key, href: coupangCategoryLink(key) }))
    .filter((x): x is { key: CategoryKey; href: string } => !!x.href);

  const slides: Slide[] = [
    {
      href: "/about/",
      eyebrow: `매일 새벽 업데이트 · ${shortDate(lastUpdated())}`,
      title: `사료·영양제 ${products.length.toLocaleString()}개\n가격을 매일 기록해요`,
      sub: "지금 가격이 저점인지 고점인지 알려드려요",
      bg: "linear-gradient(135deg,#ff6b3d,#ff9a5a)",
      emoji: "🐶",
    },
    {
      href: "/c/dog-food/s/unit/",
      eyebrow: "진짜 가성비는 단위 가격으로",
      title: "kg당 가격으로\n사료 비교하기",
      sub: "용량이 달라도 한눈에 비교",
      bg: "linear-gradient(135deg,#12a37a,#5ccfa6)",
      emoji: "⚖️",
    },
    {
      href: "/c/cat-food/s/discount/",
      eyebrow: "고양이 사료 할인율 순위",
      title: "지금 할인 폭이\n큰 고양이 사료",
      sub: "정가 대비 할인율 높은 순",
      bg: "linear-gradient(135deg,#4c6ef5,#7b9bff)",
      emoji: "🐱",
    },
    {
      href: "/c/dog-supplement/",
      eyebrow: "관절·장·피모 영양제",
      title: "강아지 영양제\n가격 한눈에",
      sub: "리뷰 많은 순으로 모아봤어요",
      bg: "linear-gradient(135deg,#9b51e0,#c084fc)",
      emoji: "💊",
    },
  ];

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

      {coupangLinks.length > 0 && (
        <section className="bg-surface px-4 py-5">
          <h2 className="text-lg font-extrabold">쿠팡 로켓배송으로 바로 사기</h2>
          <p className="text-sm text-muted">오늘 주문하면 내일 도착하는 상품을 쿠팡에서 확인하세요</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {coupangLinks.map(({ key, href }) => (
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
            ))}
          </div>
          <p className="mt-2 text-[11px] text-muted">쿠팡 파트너스 링크입니다.</p>
        </section>
      )}

      {lows.length > 0 && (
        <Section title="🔥 지금 저점인 상품" sub="최근 3개월 중 가장 싼 구간이에요">
          <ProductRail products={lows} />
        </Section>
      )}

      <Section title="오늘의 할인 TOP" sub="정가 대비 할인율이 큰 인기 상품" href="/c/dog-food/s/discount/">
        <ProductRail products={deals} />
      </Section>

      <Section title="강아지 사료 인기 TOP 10" href="/c/dog-food/">
        <ProductRail products={popular("dog-food", 10)} ranked />
      </Section>

      <Section title="고양이 사료 인기 TOP 10" href="/c/cat-food/">
        <ProductRail products={popular("cat-food", 10)} ranked />
      </Section>

      <Section title="강아지 영양제 인기" href="/c/dog-supplement/">
        <ProductRail products={popular("dog-supplement", 10)} />
      </Section>

      <Section title="고양이 영양제 인기" href="/c/cat-supplement/">
        <ProductRail products={popular("cat-supplement", 10)} />
      </Section>

      <section className="bg-surface px-4 py-6">
        <h2 className="text-lg font-extrabold">펫프라이스는 이렇게 알려드려요</h2>
        <ol className="mt-4 space-y-3">
          {[
            ["📅", "매일 가격 기록", "쇼핑몰 가격을 매일 새벽 기록해요."],
            ["📊", "저점·고점 판정", "최근 3개월 가격 범위에서 지금 가격의 위치를 알려드려요."],
            ["⚖️", "kg당 가격", "용량이 달라도 1kg당 가격으로 비교할 수 있어요."],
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
      </section>
    </div>
  );
}
