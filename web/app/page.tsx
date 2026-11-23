import type { Metadata } from "next";
import Link from "next/link";
import { coupangCategoryLink } from "@/lib/coupang";
import { bargainProducts, CATEGORIES, getCategoryProducts, getProducts, type CategoryKey, type Product } from "@/lib/data";
import { hasAnyPrice, koDate, lastCollected } from "@/lib/prices";
import { ProductList } from "@/components/ProductRow";
import { CompareBoard } from "@/components/CompareBoard";
import { Thumb } from "@/components/Thumb";
import {
  BellIcon,
  BowlIcon,
  CatIcon,
  ChartIcon,
  CompareIcon,
  DogIcon,
  DropIcon,
  FeatherIcon,
  LeafIcon,
  ListIcon,
  PillIcon,
  ProteinIcon,
  SpeedIcon,
} from "@/components/Icons";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const CATEGORY_CARDS: { key: CategoryKey; icon: React.ReactNode; tint: string; fg: string }[] = [
  { key: "dog-food", icon: <DogIcon className="h-7 w-7" />, tint: "#fff1ea", fg: "#ff6b3d" },
  { key: "cat-food", icon: <CatIcon className="h-7 w-7" />, tint: "#e8f6f0", fg: "#1f9d6c" },
  { key: "dog-supplement", icon: <PillIcon className="h-7 w-7" />, tint: "#fff6dc", fg: "#c98a00" },
  { key: "cat-supplement", icon: <PillIcon className="h-7 w-7" />, tint: "#eaf0fd", fg: "#3d6fe0" },
];

const QUICK = [
  { href: "/c/dog-food/s/protein/", label: "고단백", icon: <ProteinIcon className="h-4 w-4" /> },
  { href: "/c/dog-food/s/low-fat/", label: "저지방", icon: <FeatherIcon className="h-4 w-4" /> },
  { href: "/c/dog-food/s/low-carb/", label: "저탄수", icon: <SpeedIcon className="h-4 w-4" /> },
  { href: "/c/dog-food/s/grain-free/", label: "그레인프리", icon: <LeafIcon className="h-4 w-4" /> },
];

/** 첫 화면의 예시 비교: 성분표가 있는 서로 다른 브랜드 두 상품 */
function pickExample(): [Product, Product] | null {
  const list = getCategoryProducts("dog-food").filter((p) => p.ing?.dryMatter.protein !== undefined && p.image);
  const a = list[0];
  const b = list.find((p) => p.brand !== a?.brand);
  return a && b ? [a, b] : null;
}

function ExampleCompare({ pair }: { pair: [Product, Product] }) {
  const rows: ["protein" | "fat" | "carbs", string][] = [
    ["protein", "단백질"],
    ["fat", "지방"],
    ["carbs", "탄수화물"],
  ];
  const max = Math.max(...pair.flatMap((p) => rows.map(([k]) => p.ing!.dryMatter[k] ?? 0)), 1);
  return (
    <div className="rounded-3xl bg-surface p-4 shadow-[0_8px_30px_rgba(0,0,0,0.08)] ring-1 ring-line">
      <div className="mb-3 flex items-center justify-between text-xs">
        <span className="inline-flex items-center gap-1 font-bold text-accent">
          <CompareIcon className="h-4 w-4" /> 이렇게 비교돼요
        </span>
        <span className="text-muted">수분 제외 기준</span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {pair.map((p) => (
          <Link key={p.id} href={`/p/${p.id}/`} className="min-w-0">
            <div className="mx-auto w-20">
              <Thumb image={p.image} alt={p.name} brand={p.brand} category={p.category} size="sm" />
            </div>
            <p className="mt-1.5 truncate text-center text-xs font-bold">{p.brand}</p>
            <p className="truncate text-center text-[11px] text-muted">{p.name}</p>
          </Link>
        ))}
      </div>
      <div className="mt-3 space-y-2.5">
        {rows.map(([k, label]) => {
          const [va, vb] = pair.map((p) => p.ing!.dryMatter[k]);
          return (
            <div key={k}>
              <p className="mb-1 text-center text-[11px] font-semibold text-muted">{label}</p>
              <div className="grid grid-cols-2 items-center gap-3 tabular">
                {[va, vb].map((v, i) => {
                  const better = k === "protein" ? v === Math.max(va ?? 0, vb ?? 0) : k === "carbs" ? v === Math.min(va ?? 99, vb ?? 99) : false;
                  return (
                    <div key={i} className={`flex items-center gap-1.5 ${i === 0 ? "flex-row-reverse" : ""}`}>
                      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-2">
                        <div
                          className={`h-full rounded-full ${better ? "bg-brand" : "bg-muted/40"} ${i === 0 ? "ml-auto" : ""}`}
                          style={{ width: `${((v ?? 0) / max) * 100}%` }}
                        />
                      </div>
                      <span className={`w-11 text-xs font-extrabold ${better ? "text-brand" : ""} ${i === 0 ? "text-right" : ""}`}>
                        {v === undefined ? "-" : `${+v.toFixed(1)}%`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function Home() {
  const total = getProducts().length;
  const example = pickExample();
  const popular = getCategoryProducts("dog-food").slice(0, 5);
  const bargains = bargainProducts().slice(0, 5);
  const catPopular = getCategoryProducts("cat-food").slice(0, 5);

  return (
    <div className="pb-6">
      {/* 첫 화면: 무엇을 하는 사이트인지 */}
      <section className="relative overflow-hidden bg-gradient-to-b from-brand-soft to-bg px-5 pb-8 pt-7">
        <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-1 text-xs font-bold text-brand ring-1 ring-brand/20">
          <BowlIcon className="h-3.5 w-3.5" /> 강아지·고양이 사료 성분 비교
        </span>
        <h1 className="mt-3 text-[28px] font-black leading-[1.25] tracking-tight">
          이 사료, 성분은
          <br />
          <span className="text-brand">정말 괜찮을까?</span>
        </h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">
          포장지 숫자만 보면 헷갈려요. 수분을 뺀 같은 기준으로 단백질·지방·탄수화물을 계산해 <b className="text-ink">나란히 비교</b>해
          드려요.
        </p>
        <div className="mt-5 flex gap-2">
          <Link href="/c/dog-food/" className="flex-1 rounded-xl bg-brand py-3.5 text-center font-bold text-white shadow-sm">
            강아지 사료 비교
          </Link>
          {catPopular.length ? (
            <Link href="/c/cat-food/" className="flex-1 rounded-xl bg-ink py-3.5 text-center font-bold text-bg">
              고양이 사료 비교
            </Link>
          ) : (
            <Link href="/about/" className="flex-1 rounded-xl bg-ink py-3.5 text-center font-bold text-bg">
              비교 기준 알아보기
            </Link>
          )}
        </div>
        {example && (
          <div className="mt-6">
            <ExampleCompare pair={example} />
          </div>
        )}
      </section>

      {/* 이용 방법 */}
      <section className="px-5 py-6">
        <h2 className="text-lg font-extrabold">이렇게 써요</h2>
        <ol className="mt-3 grid grid-cols-3 gap-2">
          {[
            [<ListIcon key="i" className="h-6 w-6" />, "사료 고르기", "브랜드·성분으로 찾아요"],
            [<CompareIcon key="i" className="h-6 w-6" />, "비교담기", "최대 3개까지 담아요"],
            [<ChartIcon key="i" className="h-6 w-6" />, "한눈에 비교", "성분표가 나란히 떠요"],
          ].map(([icon, title, desc], i) => (
            <li key={i} className="rounded-2xl bg-surface p-3 ring-1 ring-line">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand">{icon}</span>
              <p className="mt-2 text-sm font-bold">
                <span className="text-brand">{i + 1}.</span> {title}
              </p>
              <p className="text-[11px] leading-snug text-muted">{desc}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* 카테고리와 빠른 필터 */}
      <section className="px-5 pb-6">
        <h2 className="text-lg font-extrabold">어떤 걸 찾으세요?</h2>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {CATEGORY_CARDS.map(({ key, icon, tint, fg }) => {
            const count = getCategoryProducts(key).length;
            const body = (
              <>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl" style={{ background: tint, color: fg }}>
                  {icon}
                </span>
                <span>
                  <span className="block text-sm font-bold">{CATEGORIES[key].name}</span>
                  <span className="text-xs text-muted">{count ? `${count}개 상품` : "준비 중"}</span>
                </span>
              </>
            );
            return count ? (
              <Link key={key} href={`/c/${key}/`} className="flex items-center gap-3 rounded-2xl bg-surface p-3.5 ring-1 ring-line hover:ring-brand">
                {body}
              </Link>
            ) : (
              <div key={key} aria-disabled className="flex items-center gap-3 rounded-2xl bg-surface p-3.5 opacity-50 ring-1 ring-line">
                {body}
              </div>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {QUICK.map((q) => (
            <Link
              key={q.label}
              href={q.href}
              className="inline-flex items-center gap-1 rounded-full bg-surface px-3 py-1.5 text-sm font-semibold ring-1 ring-line hover:text-brand"
            >
              {q.icon}
              {q.label}
            </Link>
          ))}
        </div>
      </section>

      <div className="space-y-6 px-4">
        <CompareBoard />

        {bargains.length > 0 && (
          <section>
            <div className="px-1">
              <h2 className="text-lg font-extrabold">지금 평소보다 싼 사료</h2>
              <p className="text-xs text-muted">매일 기록한 쿠팡 가격 기준 · {koDate(lastCollected()!)} 확인</p>
            </div>
            <ProductList products={bargains} />
          </section>
        )}

        {popular.length > 0 && (
          <section>
            <div className="flex items-end justify-between px-1">
              <h2 className="text-lg font-extrabold">강아지 사료</h2>
              <Link href="/c/dog-food/" className="text-sm text-muted hover:text-ink">
                전체보기 ›
              </Link>
            </div>
            <ProductList products={popular} />
          </section>
        )}

        {catPopular.length > 0 && (
          <section>
            <div className="flex items-end justify-between px-1">
              <h2 className="text-lg font-extrabold">고양이 사료</h2>
              <Link href="/c/cat-food/" className="text-sm text-muted hover:text-ink">
                전체보기 ›
              </Link>
            </div>
            <ProductList products={catPopular} />
          </section>
        )}

        {/* 왜 수분 제외 기준인가 */}
        <section className="rounded-3xl bg-surface p-5 ring-1 ring-line">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-high-bg text-high">
            <DropIcon className="h-6 w-6" />
          </span>
          <h2 className="mt-3 text-lg font-extrabold">포장지 단백질 9%, 정말 적은 걸까요?</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            습식 사료는 대부분이 수분이라 포장지 숫자가 작아 보여요. 수분을 빼고 계산하면 순위가 뒤집히기도 해요.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2 text-center text-sm tabular">
            {[
              ["건사료", "수분 10%", "26%", "28.9%"],
              ["습식 캔", "수분 78%", "9%", "40.9%"],
            ].map(([name, water, label, dm]) => (
              <div key={name} className="rounded-2xl bg-surface-2 p-3">
                <p className="font-bold">{name}</p>
                <p className="text-xs text-muted">{water}</p>
                <p className="mt-2 text-xs text-muted">
                  포장지 단백질 <b className="text-ink">{label}</b>
                </p>
                <p className="mt-1 text-xs text-muted">수분 제외</p>
                <p className="text-xl font-black text-brand">{dm}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted">펫프라이스의 모든 비교는 수분을 뺀 기준이에요.</p>
        </section>

        {/* 예고 (가격 기록이 생기면 사라진다) */}
        {!hasAnyPrice() && (
        <section className="flex gap-3 rounded-3xl bg-ink p-5 text-bg">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10">
            <BellIcon className="h-6 w-6" />
          </span>
          <div>
            <p className="text-xs font-bold text-brand">곧 오픈</p>
            <p className="font-extrabold">쿠팡 가격 추이 · 저점 알림</p>
            <p className="mt-1 text-sm opacity-70">사료값이 평소보다 싸졌는지 그래프로 보여 드리고, 떨어지면 알려 드릴게요.</p>
          </div>
        </section>
        )}

        {/* 쿠팡 둘러보기 */}
        <section>
          <h2 className="px-1 text-sm font-bold text-muted">쿠팡에서 둘러보기</h2>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {(Object.keys(CATEGORIES) as CategoryKey[]).map((key) => {
              const href = coupangCategoryLink(key);
              return href ? (
                <a
                  key={key}
                  href={href}
                  target="_blank"
                  rel="sponsored nofollow noopener"
                  className="flex items-center justify-between rounded-xl bg-surface px-3.5 py-3 text-sm font-semibold ring-1 ring-line hover:ring-[#e52528]"
                >
                  {CATEGORIES[key].name}
                  <span className="text-[#e52528]" aria-hidden>
                    ›
                  </span>
                </a>
              ) : null;
            })}
          </div>
          <p className="mt-2 px-1 text-[11px] text-muted">쿠팡 파트너스 링크입니다 · 등록 상품 {total}개</p>
        </section>
      </div>
    </div>
  );
}
