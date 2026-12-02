import type { Metadata } from "next";
import Link from "next/link";
import { bargainProducts, CATEGORIES, getCategoryProducts, sortedCategoryProducts, type CategoryKey, type Product, type SortKey } from "@/lib/data";
import { hasAnyPrice, lastCollectedLabel } from "@/lib/prices";
import { GUIDES } from "@/lib/guides";
import { getBrands } from "@/lib/brands";
import { ProductList } from "@/components/ProductRow";
import { ProductGrid, ProductRail } from "@/components/ProductCard";
import { Thumb } from "@/components/Thumb";
import { Band, Em, Section } from "@/components/ui";
import { Carousel, SpeciesMenu, TabbedList, type MenuItem } from "@/components/HomeWidgets";
import { categoryHref } from "@/components/CategoryList";
import { PetPick } from "@/components/PetPick";
import { InstallHint } from "@/components/InstallHint";
import { NumBadge } from "@/components/NumBadge";
import { shortName, vsPairs, vsSlug } from "@/lib/similar";
import { BellIcon, DropIcon, TrophyIcon } from "@/components/Icons";
import { BoneTreat, Capsule, CatCheese, CatFace, DogFace, DogSamoyed, Feather, KibbleBowl, Leaves, Meat, Scale, ToyBall } from "@/components/CuteIcons";

export const metadata: Metadata = { alternates: { canonical: "/", types: { "application/rss+xml": [{ url: "/rss.xml", title: "멍냥밥" }] } } };

/** 같은 제품을 여러 판매 링크로 등록한 경우(성분이 똑같음) 한 번만 보여 준다 */
function uniq(list: Product[]): Product[] {
  const seen = new Set<string>();
  return list.filter((p) => {
    const key = `${p.brand}|${p.ing?.dryMatter.protein}|${p.ing?.dryMatter.fat}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const ico = "h-11 w-11 sm:h-14 sm:w-14";

/** 강아지/고양이 아이콘 메뉴 (상품이 없는 분류는 '곧 오픈'으로 표시) */
function menuFor(species: "dog" | "cat"): MenuItem[] {
  const food = `${species}-food` as CategoryKey;
  const supp = `${species}-supplement` as CategoryKey;
  const treat = `${species}-treat` as CategoryKey;
  const goods = `${species}-goods` as CategoryKey;
  const soon = (k: CategoryKey) => (getCategoryProducts(k).length ? undefined : "곧 오픈");
  // 간식·용품은 상품이 들어오면 자동으로 주소가 연결된다 (그전까지 '준비 중')
  const open = (k: CategoryKey) => (getCategoryProducts(k).length ? `/c/${k}/` : null);
  const ready = (k: CategoryKey) => (getCategoryProducts(k).length ? undefined : "준비 중");
  // 1줄: 무엇을 사나 (강아지·고양이 화면의 타일과 같은 순서), 2줄: 어떻게 고르나 (2026-11-27)
  return [
    { href: `/c/${food}/`, label: "사료", sub: soon(food), icon: <KibbleBowl className={ico} />, tone: "bg-brand-soft" },
    { href: open(treat), label: "간식", sub: ready(treat), icon: <BoneTreat className={ico} />, tone: "bg-butter-soft" },
    { href: `/c/${supp}/`, label: "영양제", sub: soon(supp), icon: <Capsule className={ico} />, tone: "bg-butter-soft" },
    { href: open(goods), label: "용품", sub: ready(goods), icon: <ToyBall className={ico} />, tone: "bg-sky-soft" },
    // 성분 조건은 설명이 있는 조건별 순위 페이지로 (저탄수는 사료 목록의 정렬·필터에 남아 있다)
    { href: `/best/${species}-high-protein/`, label: "고단백", icon: <Meat className={ico} />, tone: "bg-brand-soft" },
    { href: `/best/${species}-low-fat/`, label: "저지방", icon: <Feather className={ico} />, tone: "bg-sky-soft" },
    { href: `/best/${species}-grain-free/`, label: "그레인프리", icon: <Leaves className={ico} />, tone: "bg-mint-soft" },
    { href: "/tools/feeding/", label: "급여량 계산", icon: <Scale className={ico} />, tone: "bg-lilac-soft" },
  ];
}

function EmptySpecies({ name, icon }: { name: string; icon: React.ReactNode }) {
  return (
    <div className="mt-4 flex items-center gap-4 rounded-3xl bg-lilac-soft p-5">
      <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-chip">{icon}</span>
      <div>
        <p className="font-extrabold">{name} 사료를 준비하고 있어요</p>
        <p className="mt-0.5 text-[13px] leading-relaxed text-muted">쿠팡 상품이 연결되면 성분 비교와 랭킹이 바로 채워져요.</p>
      </div>
    </div>
  );
}

/** 배너 한 장 */
function Slide({ href, tone, label, title, sub, art }: { href: string; tone: string; label: string; title: React.ReactNode; sub: string; art: React.ReactNode }) {
  return (
    <Link href={href} className={`relative flex h-[210px] flex-col justify-between overflow-hidden p-6 sm:h-[230px] ${tone}`}>
      <div className="relative z-[1] max-w-[58%]">
        <p className="text-[20px] leading-[1.28] font-black tracking-tight sm:text-[26px]">{title}</p>
        <p className="mt-2 text-[13px] leading-snug text-ink/70">{sub}</p>
      </div>
      <p className="relative z-[1] self-start text-xs font-bold text-ink/60">{label}</p>
      <div className="absolute bottom-0 right-0 top-0 flex w-[40%] items-center justify-center sm:w-[44%]">{art}</div>
    </Link>
  );
}

function ProductBubble({ p, className = "" }: { p: Product; className?: string }) {
  return (
    <div className={`w-[78px] rounded-2xl bg-white p-1.5 shadow-[0_6px_16px_rgba(0,0,0,0.10)] sm:w-[110px] ${className}`}>
      <Thumb image={p.image} alt="" brand={p.brand} category={p.category} size="sm" />
    </div>
  );
}

export default function Home() {
  const dog = getCategoryProducts("dog-food");
  const cat = getCategoryProducts("cat-food");
  const top = uniq(sortedCategoryProducts("dog-food", "protein"));
  const lowCarb = uniq(sortedCategoryProducts("dog-food", "low-carb"));
  // 평소보다 싼 상품: 전체 + 분류별 탭 (상품이 있는 분류만, 두 분류 이상일 때만 탭을 보인다)
  const allBargains = bargainProducts();
  const bargains = allBargains.slice(0, 10);
  const bargainGroups: [string, (c: string) => boolean][] = [
    ["사료", (c) => c.endsWith("-food")],
    ["간식", (c) => c.endsWith("-treat")],
    ["영양제", (c) => c.endsWith("-supplement")],
    ["용품", (c) => c.endsWith("-goods")],
  ];
  const bargainTabs = bargainGroups
    .map(([label, is]) => ({ label, list: allBargains.filter((p) => is(p.category)).slice(0, 10) }))
    .filter((t) => t.list.length > 0);
  const vs = vsPairs().slice(0, 3);
  const topFoodBrands = getBrands()
    .filter((b) => b.formulas > 0)
    .sort((a, b) => b.products.length - a.products.length)
    .slice(0, 10);
  const withImg = uniq(dog.filter((p) => p.image && p.ing));
  const pair = [withImg[0], withImg.find((p) => p.brand !== withImg[0]?.brand)].filter(Boolean) as Product[];

  const slides = [
    <Slide
      key="compare"
      href="/c/dog-food/"
      tone="bg-brand-soft"
      label="성분 비교"
      title={
        <>
          어떤 사료가 나을까?
          <br />
          나란히 비교해요
        </>
      }
      sub="수분을 뺀 단백질·지방·탄수화물을 한눈에"
      art={
        pair.length === 2 ? (
          <div className="relative h-full w-full">
            <ProductBubble p={pair[0]} className="absolute left-0 top-8 -rotate-6" />
            <ProductBubble p={pair[1]} className="absolute bottom-6 right-4 rotate-6" />
            <NumBadge n="VS" size={40} fontSize={14} bg="var(--brand)" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 drop-shadow-lg" />
          </div>
        ) : null
      }
    />,
    top[0] && (
      <Slide
        key="ranking"
        href="/ranking/"
        tone="bg-mint-soft"
        label="성분 랭킹"
        title={
          <>
            수분 빼고 보면
            <br />
            순위가 바뀌어요
          </>
        }
        sub="단백질·지방·탄수화물 랭킹 보기"
        art={
          <div className="relative">
            <ProductBubble p={top[0]} className="sm:!w-[130px]" />
            <span className="absolute -right-3 -top-3 flex h-11 w-11 items-center justify-center rounded-full bg-butter text-white shadow-lg">
              <TrophyIcon className="h-6 w-6" />
            </span>
          </div>
        }
      />
    ),
    <Slide
      key="water"
      href="/guide/dry-matter/"
      tone="bg-lilac-soft"
      label="사료 가이드"
      title={
        <>
          포장지 단백질 9%,
          <br />
          정말 적을까요?
        </>
      }
      sub="수분을 빼면 40.9%가 돼요"
      art={
        <div className="flex items-end gap-3 pb-2" aria-hidden>
          {[
            ["9%", 18, "bg-chip text-muted"],
            ["40.9%", 82, "bg-lilac text-white"],
          ].map(([v, h, c]) => (
            <div key={v as string} className="flex flex-col items-center gap-1">
              <span className="text-xs font-black">{v}</span>
              <span className={`w-12 rounded-t-xl ${c}`} style={{ height: (h as number) * 1.4 }} />
            </div>
          ))}
        </div>
      }
    />,
    !hasAnyPrice() && (
      <Slide
        key="price"
        href="/about/"
        tone="bg-butter-soft"
        label="곧 오픈"
        title={
          <>
            쿠팡 사료값,
            <br />
            지금 싼 걸까?
          </>
        }
        sub="가격 추이 그래프와 저점 알림을 준비 중이에요"
        art={
          <svg viewBox="0 0 140 110" className="w-[130px]" aria-hidden>
            <path d="M8 40 H38 V62 H66 V30 H92 V78 H120" fill="none" stroke="var(--butter)" strokeWidth="5" strokeLinejoin="round" />
            <circle cx="120" cy="78" r="8" fill="var(--brand)" />
            <rect x="96" y="88" width="44" height="18" rx="9" fill="var(--brand)" />
            <text x="118" y="101" textAnchor="middle" fontSize="11" fontWeight="900" fill="white">
              저점!
            </text>
          </svg>
        }
      />
    ),
  ].filter(Boolean) as React.ReactNode[];

  const pick: [SortKey, string][] = [
    ["protein", "고단백"],
    ["low-fat", "저지방"],
    ["low-carb", "저탄수"],
    ["grain-free", "그레인프리"],
  ];

  return (
    <div className="pb-6">
      <div className="px-5 pt-4">
        <Carousel slides={slides} />
      </div>

      <div className="px-5 pt-6">
        <SpeciesMenu
          tabs={[
            { label: "강아지", face: <DogFace className="h-7 w-7" />, items: menuFor("dog"), empty: dog.length ? undefined : <EmptySpecies name="강아지" icon={<DogSamoyed className="h-12 w-12" />} /> },
            { label: "고양이", face: <CatFace className="h-7 w-7" />, items: menuFor("cat"), empty: cat.length ? undefined : <EmptySpecies name="고양이" icon={<CatCheese className="h-12 w-12" />} /> },
          ]}
        />
      </div>

      {/* 마이펫 맞춤 추천 */}
      <div className="space-y-3 px-5 pt-7">
        <PetPick />
        <InstallHint />
      </div>

      {/* 가이드 바로가기 */}
      <div className="grid grid-cols-3 gap-2 px-5 py-6">
        {GUIDES.slice(0, 3).map((g, i) => (
          <Link key={g.slug} href={`/guide/${g.slug}/`} className="min-w-0 rounded-2xl border border-line px-3 py-3 hover:border-brand">
            <p className={`text-[14px] font-black sm:text-[15px] ${["text-brand", "text-mint", "text-lilac"][i]}`}>{["성분표 읽기", "수분 제외", "탄수화물"][i]} ›</p>
            <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-muted sm:text-xs">{g.title}</p>
          </Link>
        ))}
      </div>

      {/* 브랜드로 보기 (2026-12-02: 브랜드 페이지로 가는 길이 바닥글에만 있어 몰랐다는 지적) — 사료가 있는 브랜드 중 상품이 많은 순 */}
      {topFoodBrands.length > 0 && (
        <div className="px-5 pb-6">
          <div className="flex items-end justify-between">
            <h2 className="text-[17px] font-extrabold tracking-tight">브랜드로 보기</h2>
            <Link href="/brand/" className="text-[13px] font-bold text-muted hover:text-ink">
              전체 브랜드 ›
            </Link>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {topFoodBrands.map((b) => (
              <Link key={b.slug} href={`/brand/${b.slug}/`} className="rounded-full bg-surface-2 px-3.5 py-2 text-[14px] font-bold hover:bg-brand-soft">
                {b.name}
              </Link>
            ))}
          </div>
        </div>
      )}

      <Band />

      <div className="space-y-12 px-5 py-8">
        {bargains.length > 0 && (
          <Section
            eyebrow="가격 기록"
            title={
              <>
                지금 <Em>평소보다 싼</Em> 상품
              </>
            }
            sub={`쿠팡 가격 기록 기준 · 마지막 확인 ${lastCollectedLabel()}`}
          >
            {bargainTabs.length >= 2 ? (
              <TabbedList
                tabs={[
                  { label: "전체", content: <div className="pt-4"><ProductRail products={bargains} /></div> },
                  ...bargainTabs.map((t) => ({ label: t.label, content: <div className="pt-4"><ProductRail products={t.list} /></div> })),
                ]}
              />
            ) : (
              <ProductRail products={bargains} />
            )}
          </Section>
        )}

        {top.length > 0 && (
          <Section
            title={
              <>
                수분 빼고 본
                <br />
                <Em>단백질 함량</Em> 순위
              </>
            }
            more={{ href: "/ranking/" }}
          >
            <ProductRail products={top.slice(0, 10)} ranked />
          </Section>
        )}

        {dog.length > 0 && (
          <Section
            title={
              <>
                우리 아이에게 맞게
                <br />
                <Em>성분별로</Em> 골라보세요
              </>
            }
          >
            <TabbedList
              tabs={pick.map(([sort, label]) => {
                const list = uniq(sortedCategoryProducts("dog-food", sort));
                return {
                  label,
                  content: (
                    <>
                      {list.length ? (
                        <ProductList products={list.slice(0, 3)} />
                      ) : (
                        <p className="py-8 text-center text-sm text-muted">아직 이 조건에 맞는 상품이 없어요</p>
                      )}
                      <Link
                        href={categoryHref("dog-food", sort)}
                        className="mt-1 block rounded-2xl border border-line py-3.5 text-center text-[15px] font-bold hover:border-ink"
                      >
                        {label} 사료 전체보기
                      </Link>
                    </>
                  ),
                };
              })}
            />
          </Section>
        )}

        {vs.length > 0 && (
          <Section
            title={
              <>
                많이 비교하는 사료,
                <br />
                <Em>둘 중 뭐가</Em> 다를까?
              </>
            }
            more={{ href: "/vs/" }}
          >
            <ul className="space-y-2">
              {vs.map(([a, b]) => (
                <li key={vsSlug(a, b)}>
                  <Link href={`/vs/${vsSlug(a, b)}/`} className="flex items-center gap-3 rounded-2xl bg-surface-2 p-3">
                    <div className="flex -space-x-3">
                      {[a, b].map((p) => (
                        <div key={p.id} className="w-12 overflow-hidden rounded-xl ring-2 ring-surface-2">
                          <Thumb image={p.image} alt="" brand={p.brand} category={p.category} size="sm" />
                        </div>
                      ))}
                    </div>
                    <p className="min-w-0 flex-1 text-[14px] leading-snug">
                      <b>{a.brand} {shortName(a)}</b> <span className="font-black text-brand">vs</span> <b>{b.brand} {shortName(b)}</b>
                    </p>
                    <span className="text-muted" aria-hidden>
                      ›
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {/* 띠 배너 */}
        <Link href="/guide/dry-matter/" className="flex items-center gap-4 rounded-3xl bg-mint-soft px-5 py-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-chip text-mint">
            <DropIcon className="h-7 w-7" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-extrabold">습식 캔 단백질 9%가 건사료보다 높다고?</p>
            <p className="text-[13px] text-mint">수분 빼고 계산하는 법 보기 ›</p>
          </div>
        </Link>

        {lowCarb.length > 0 && (
          <Section
            title={
              <>
                수분 빼고 본
                <br />
                <Em tone="text-lilac">탄수화물 비율이 낮은</Em> 사료
              </>
            }
            more={{ href: categoryHref("dog-food", "low-carb") }}
          >
            <ProductRail products={lowCarb.slice(0, 10)} />
          </Section>
        )}

        {!hasAnyPrice() && (
          <div className="flex items-center gap-4 rounded-3xl bg-butter-soft px-5 py-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-chip text-butter">
              <BellIcon className="h-7 w-7" />
            </span>
            <div>
              <p className="text-xs font-extrabold text-butter">곧 오픈</p>
              <p className="text-[15px] font-extrabold">쿠팡 가격 추이 · 저점 알림</p>
              <p className="text-[13px] text-muted">사료값이 평소보다 싸지면 알려 드릴게요.</p>
            </div>
          </div>
        )}

        {dog.length > 0 && (
          <Section title={CATEGORIES["dog-food"].name} sub={`${dog.length}개 상품`} more={{ href: "/c/dog-food/" }}>
            <ProductGrid products={dog.slice(0, 6)} />
          </Section>
        )}

        {cat.length > 0 && (
          <Section title={CATEGORIES["cat-food"].name} sub={`${cat.length}개 상품`} more={{ href: "/c/cat-food/" }}>
            <ProductGrid products={cat.slice(0, 6)} />
          </Section>
        )}

        <Section title="사료 성분 가이드" more={{ href: "/guide/" }}>
          <ul className="divide-y divide-line">
            {GUIDES.slice(0, 5).map((g) => (
              <li key={g.slug}>
                <Link href={`/guide/${g.slug}/`} className="flex items-center gap-3 py-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-bold">{g.title}</p>
                    <p className="mt-0.5 line-clamp-1 text-[13px] text-muted">{g.summary}</p>
                  </div>
                  <span className="text-muted" aria-hidden>
                    ›
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </div>
  );
}
