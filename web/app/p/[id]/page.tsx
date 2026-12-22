import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CATEGORIES, isGoods, getAllActiveProducts, getCategoryProducts, getInactiveProducts, getProduct, hasNutrients, type Product } from "@/lib/data";
import { ProductRail } from "@/components/ProductCard";
import { Thumb } from "@/components/Thumb";
import { MacroBar, NutritionTable } from "@/components/NutritionTable";
import { PetDaily } from "@/components/PetDaily";
import { CompareToggle, RecordView, SaveToggle } from "@/components/CompareButton";
import { PriceAlertButton } from "@/components/PriceAlert";
import { canCompare, kcalBasis } from "@/lib/compare-basis";
import { ProductGrid } from "@/components/ProductCard";
import { PriceChart } from "@/components/PriceChart";
import { VerdictCard } from "@/components/Verdict";
import { PriceTag, RocketBadge, priceBadge } from "@/components/PriceTag";
import { getChartPoints, koDate, koDateTime, type PriceSummary } from "@/lib/prices";
import { MIN_DAYS_FOR_VERDICT } from "@/lib/stats";
import { won, wonUnit } from "@/lib/format";
import { PanelSection } from "@/components/ui";
import { PetFit } from "@/components/PetFit";
import { NumBadge } from "@/components/NumBadge";
import { ProductReviews } from "@/components/community/ProductReviews";
import { caPRatio, shortName, similarProducts, vsSlug } from "@/lib/similar";
import { ALLERGEN_LABEL } from "@/lib/allergens";
import { brandSlug } from "@/lib/brands";
import { ShareButtons } from "@/components/KakaoShare";

export const dynamicParams = false;

export function generateStaticParams() {
  // 숨긴 상품도 페이지는 남긴다 (공유·검색 링크가 깨지지 않게 '지금 판매하지 않아요' 안내)
  // 같은 제품의 다른 용량·판매처 페이지도 만든다 (목록에는 대표만 나온다)
  return [...getAllActiveProducts(), ...getInactiveProducts()].map((p) => ({ id: p.id }));
}

/** 쿠팡에서 찾지 못해 숨긴 상품의 페이지: 구매 버튼 없이 안내만 */
function GonePage({ p }: { p: Product }) {
  const cat = CATEGORIES[p.category];
  return (
    <div className="px-5 py-8">
      <div className="mx-auto max-w-[220px] opacity-60 grayscale">
        <Thumb image={p.image} alt={p.name} brand={p.brand} category={p.category} size="md" />
      </div>
      <p className="mt-5 text-[13px] font-bold text-muted">{p.brand}</p>
      <h1 className="mt-1 text-[20px] leading-snug font-extrabold">{p.name}</h1>
      <p className="mt-4 rounded-2xl bg-surface-2 p-4 text-sm leading-relaxed">
        <b>지금 쿠팡에서 이 상품을 찾을 수 없어요.</b> 판매가 끝났거나 잠시 품절일 수 있어요. 쿠팡에서 다시 판매되면 자동으로 돌아와요.
      </p>
      <Link href={`/c/${p.category}/`} className="mt-4 inline-block rounded-full bg-brand px-5 py-3 text-sm font-extrabold text-white">
        다른 {cat.name} 보기
      </Link>
    </div>
  );
}

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = (await params).id;
  const p = getProduct(id);
  if (!p) {
    const gone = getInactiveProducts().find((x) => x.id === id);
    return gone ? { title: `${gone.name} (판매 확인 중)`, robots: { index: false, follow: true } } : {};
  }
  const dm = p.ing?.dryMatter;
  const summary = dm?.protein !== undefined ? ` 조단백질 ${dm.protein}%, 조지방 ${dm.fat ?? "-"}% (수분 제외).` : "";
  const goods = isGoods(p.category);
  return {
    title: goods ? `${p.name} 가격 비교` : `${p.name} 성분·원료 분석`,
    description: goods
      ? `${p.name}의 쿠팡 가격 변화를 확인하고 다른 ${CATEGORIES[p.category].name}과 비교하세요.`
      : `${p.name}의 영양 성분과 원료 구성을 확인하고 다른 ${CATEGORIES[p.category].kind}와 비교하세요.${summary}`,
    // 같은 제품의 다른 용량·판매처 페이지는 대표 페이지를 원본으로 알린다 (검색 결과 중복 방지)
    alternates: { canonical: `/p/${p.representative ?? p.id}/` },
    // 성분표가 없는 페이지는 내용이 가격뿐이라 검색에 올리지 않는다 (링크는 따라가게. 사이트맵에서도 뺌, 2026-12-22)
    robots: hasNutrients(p) ? undefined : { index: false, follow: true },
    // 공유 이미지: 성분 그래프 (app/og/p). 상품 사진은 권리 문제로 쓰지 않는다
    openGraph: { images: [{ url: `/og/p/${p.representative ?? p.id}.png`, width: 1200, height: 630 }] },
  };
}

type Key = "protein" | "fat" | "carbs";
const LABEL: Record<Key, string> = { protein: "단백질", fat: "지방", carbs: "탄수화물" };

/** 같은 분류(성분표 있는 상품) 평균. 5개 미만이면 의미가 없어 계산하지 않는다. */
function categoryAverage(p: Product): Partial<Record<Key, number>> {
  const list = getCategoryProducts(p.category).filter((q) => q.ing);
  const avg = (k: Key) => {
    const vals = list.map((q) => q.ing!.dryMatter[k]).filter((v): v is number => v !== undefined);
    return vals.length >= 5 ? vals.reduce((a, b) => a + b, 0) / vals.length : undefined;
  };
  return { protein: avg("protein"), fat: avg("fat"), carbs: avg("carbs") };
}

function verdictNote(pr: PriceSummary): string {
  const span = Math.min(pr.days, 90);
  if (pr.vsAvg !== null) {
    const v = Math.round(pr.vsAvg);
    return `최근 ${span}일 평균 ${won(pr.avg)}보다 ${v === 0 ? "비슷해요" : `${Math.abs(v)}% ${v < 0 ? "싸요" : "비싸요"}`}`;
  }
  return `최근 ${span}일 최저 ${won(pr.min)} · 최고 ${won(pr.max)}`;
}

/** 쿠팡 가격 카드: 현재가, 판정, 최저·평균·최고, 그래프 */
function PriceSection({ id, pr, since }: { id: string; pr: PriceSummary; since: string | null }) {
  const history = getChartPoints(id, since);
  // 직전 기록과 비교 (어제 또는 마지막으로 가격이 바뀐 날)
  const prev = history.length >= 2 ? history[history.length - 2] : null;
  // (기록은 하루 단위로 펼쳐져 있어 바로 앞 기록이 어제 가격이다)
  const change = prev ? { diff: pr.current - prev.price, label: "어제" } : null;
  const badge = priceBadge(pr);
  const span = Math.min(pr.days, 90);
  return (
    <PanelSection title="쿠팡 가격" sub={`${koDateTime(pr.asOf, pr.asOfTime)} 쿠팡 기준이에요. 쿠팡 가격은 하루에도 여러 번 바뀌어 지금과 다를 수 있으니, 최종 가격은 쿠팡에서 확인해 주세요.`}>
      <div className="flex flex-wrap items-end gap-x-2 gap-y-1 tabular">
        <p className="text-[32px] leading-none font-black tracking-tight">{won(pr.current)}</p>
        {pr.rocket && <RocketBadge className="mb-1 text-xs" />}
        {badge && <span className="mb-0.5 rounded-md bg-low-bg px-2 py-0.5 text-xs font-bold text-low">{badge}</span>}
      </div>
      {pr.unit && (
        <p className="mt-1.5 text-sm text-muted tabular">
          {pr.unit.label} {wonUnit(pr.unit.value)}
        </p>
      )}
      {pr.verdict !== "collecting" ? (
        <div className="mt-4">
          <VerdictCard verdict={pr.verdict} note={verdictNote(pr)} />
        </div>
      ) : (
        <p className="mt-4 rounded-2xl bg-surface-2 p-3.5 text-sm leading-relaxed text-muted">
          {pr.days <= 1 ? (
            <>
              가격 기록 <b className="text-ink">1일째</b>예요. 매일 쿠팡 가격을 기록해서, 내일부터 어제와 비교한 가격 변화를 보여 드려요.
            </>
          ) : pr.days < MIN_DAYS_FOR_VERDICT ? (
            <>
              가격 기록 <b className="text-ink">{pr.days}일째</b>예요. {MIN_DAYS_FOR_VERDICT}일 넘게 쌓이면 지금 가격이 싼 편인지 비싼 편인지 알려 드려요.
            </>
          ) : (
            <>
              최근 {pr.days}일 동안 가격이 그대로예요.
            </>
          )}
        </p>
      )}
      {change && (
        <p className={`mt-2 text-sm font-bold tabular ${change.diff < 0 ? "text-low" : change.diff > 0 ? "text-high" : "text-muted"}`}>
          {change.diff === 0
            ? `${change.label}와 같은 가격이에요`
            : `${change.label}보다 ${won(Math.abs(change.diff))} ${change.diff < 0 ? "내렸어요" : "올랐어요"}`}
        </p>
      )}
      {pr.days >= 2 && (
        <dl className="mt-3 grid grid-cols-3 gap-2 text-center text-sm tabular">
          {(
            [
              [`${span}일 최저`, pr.min, "text-low"],
              [`${span}일 평균`, pr.avg, "text-ink"],
              [`${span}일 최고`, pr.max, "text-high"],
            ] as const
          ).map(([k, v, c]) => (
            <div key={k} className="rounded-2xl bg-surface-2 px-2 py-2.5">
              <dt className="text-xs text-muted">{k}</dt>
              <dd className={`font-bold ${c}`}>{won(v)}</dd>
            </div>
          ))}
        </dl>
      )}
      {pr.days >= 2 && pr.skipped.length > 0 && (
        <p className="mt-1.5 text-[12px] leading-snug text-muted">
          하루만 있었던 가격({pr.skipped.map((x) => `${koDate(x.date)} ${won(x.price)}`).join(", ")})은 일시적인 값일 수 있어 최저·평균·최고에서 뺐어요.
        </p>
      )}
      <div className="mt-4">
        <PriceChart points={history} />
      </div>
    </PanelSection>
  );
}

export default async function ProductPage({ params }: Props) {
  const id = (await params).id;
  const p = getProduct(id);
  if (!p) {
    const gone = getInactiveProducts().find((x) => x.id === id);
    if (gone) return <GonePage p={gone} />;
    notFound();
  }
  const cat = CATEGORIES[p.category];
  // 용품은 성분표가 없다: 성분·반려동물 맞춤 칸을 빼고 가격만 보여 준다
  const goods = isGoods(p.category);
  const ing = p.ing;
  const dm = ing?.dryMatter;
  const avg = categoryAverage(p);
  const top = ing?.ingredients.slice(0, 5) ?? [];
  const sameBrand = getCategoryProducts(p.category).filter((q) => q.id !== p.id && q.brand === p.brand).slice(0, 6);
  const others = getCategoryProducts(p.category).filter((q) => q.id !== p.id && q.brand !== p.brand).slice(0, 10);
  const similar = similarProducts(p, 3);
  const facts = (
    [
      ["권장 연령", ing?.age],
      ["칼로리", p.energy ? `${p.energy.kcal.toLocaleString()} kcal/kg${p.energy.calculated ? " (보증성분으로 계산)" : ""}` : null],
      ["원산지", ing?.origin],
      ["용량", p.sizes],
    ] as [string, string | null | undefined][]
  ).filter((x): x is [string, string] => !!x[1]);

  return (
    <article className="pb-4">
      <RecordView id={p.id} />

      {/* 상품 머리: 사진 · 이름 · 핵심 성분 · 기본 정보 */}
      <div className="px-5 pt-4">
        <Link href={`/c/${p.category}/`} className="-mx-1 inline-block px-1 py-1.5 text-[13px] font-semibold text-muted hover:text-ink">
          {cat.name} ›
        </Link>
        <div className="mt-2">
          <div className="overflow-hidden rounded-3xl bg-surface-2">
            <div className="mx-auto max-w-[300px] p-5">
              <Thumb image={p.image} alt={p.name} brand={p.brand} category={p.category} size="lg" />
            </div>
          </div>
          <div className="min-w-0 pt-5">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                {p.brand ? (
                  <Link href={`/brand/${brandSlug(p.brand)}/`} className="text-sm font-extrabold text-brand hover:underline">
                    {p.brand} ›
                  </Link>
                ) : (
                  <p className="text-sm font-extrabold text-brand">브랜드 미상</p>
                )}
                <h1 className="mt-1 text-[22px] font-extrabold leading-snug tracking-tight">{p.name}</h1>
              </div>
              <SaveToggle id={p.id} className="-mr-2 shrink-0" />
            </div>
            {p.grainFree && <span className="mt-2 inline-block rounded-md bg-normal-bg px-2 py-0.5 text-xs font-bold text-normal">그레인프리</span>}
            {p.price && (
              <div className="mt-3">
                <PriceTag price={p.price} size="md" />
              </div>
            )}

            {dm?.protein !== undefined && (
              <>
                <dl className="mt-4 grid grid-cols-3 gap-2 tabular">
                  {(["protein", "fat", "carbs"] as Key[]).map((k) => (
                    <div key={k} className={`rounded-2xl px-3 py-3 ${k === "protein" ? "bg-brand-soft" : "bg-surface-2"}`}>
                      <dt className={`text-[13px] font-semibold ${k === "protein" ? "text-brand" : "text-muted"}`}>{LABEL[k]}</dt>
                      <dd className="mt-0.5 text-[26px] leading-none font-black tracking-tight">
                        {dm[k] === undefined ? "-" : Math.round(dm[k]!)}
                        <span className="ml-0.5 text-sm font-bold">%</span>
                      </dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-1.5 text-xs text-muted">수분을 뺀 기준 · 탄수화물은 추정치</p>
              </>
            )}

            {!goods && (
              <div className="mt-4">
                <PetFit id={p.id} />
              </div>
            )}

            {facts.length > 0 && (
              <dl className="mt-4 divide-y divide-line border-y border-line text-[15px]">
                {facts.map(([k, v]) => (
                  <div key={k} className="flex gap-4 py-2.5">
                    <dt className="w-20 shrink-0 text-muted">{k}</dt>
                    <dd className="min-w-0 font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
            )}

            <ShareButtons
              className="mt-4"
              kind="product"
              path={`/p/${p.id}/`}
              image={`/og/p/${p.id}.png`}
              title={`${p.brand ? `${p.brand} ` : ""}${shortName(p)} 성분`}
              description={
                dm?.protein !== undefined
                  ? `수분 제외 단백질 ${Math.round(dm.protein)}% · 지방 ${dm.fat === undefined ? "-" : Math.round(dm.fat)}% · 탄수화물 ${dm.carbs === undefined ? "-" : Math.round(dm.carbs)}%`
                  : "사료 성분을 한눈에 비교해 보세요"
              }
            />
          </div>
        </div>
      </div>

      <div className="mt-7">
        {p.price && <PriceSection id={p.id} pr={p.price} since={p.admin.linkedAt} />}

        {p.variants.length > 0 && (
          <PanelSection title="다른 용량·판매처" sub="같은 제품을 다른 용량이나 판매처에서도 팔아요. 성분은 같아요.">
            <ul className="divide-y divide-line">
              {p.variants.map((v) => (
                <li key={v.id}>
                  <Link href={`/p/${v.id}/`} className="flex items-center gap-3 py-2.5">
                    <span className="min-w-0 flex-1 text-[14px] leading-snug">{v.name}</span>
                    <span className="shrink-0 text-right tabular">
                      <b className="block text-[15px]">{v.price !== null ? `${v.price.toLocaleString("ko-KR")}원` : "-"}</b>
                      {v.unit && <span className="text-[11px] text-muted">{v.unit}</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </PanelSection>
        )}

        {goods ? null : ing && (ing.dryMatter.protein !== undefined || ing.asFed.protein !== undefined) ? (
          <PanelSection title="영양 성분" sub="사료끼리는 수분이 달라서 '수분 제외' 값으로 비교하는 게 정확해요">
            {ing.dryMatter.protein !== undefined ? (
              <div>
                <p className="mb-2 text-sm font-bold">성분 구성 (수분 제외)</p>
                <MacroBar ing={ing} />
              </div>
            ) : (
              // 수분 값이 확인되지 않으면 추정하지 않는다: 포장 표기 값만 보여 준다
              <p className="rounded-2xl bg-surface-2 p-3.5 text-sm leading-relaxed">
                <b>수분 표기를 확인하지 못했어요.</b> 수분 값 없이는 수분 제외 값을 정확히 계산할 수 없어서, 아래에는 성분표에 적힌 값만 보여 드려요.
                {kcalBasis(p)
                  ? " 열량 표기가 있어서 다른 사료와는 '1,000kcal당' 양으로 비교할 수 있어요."
                  : " 열량 표기도 없어 다른 사료와의 비교에서는 빠져요."}
              </p>
            )}
            <div className="mt-6">
              <NutritionTable ing={ing} energy={p.energy} />
              {p.energy && Object.keys(ing.asFed).length > 0 && (
                <p className="mt-2 text-xs leading-relaxed text-muted">
                  1,000kcal당은 같은 열량만큼 먹였을 때 든 양이에요. 열량이 다른 사료끼리 비교할 때 써요
                  {p.energy.calculated ? " (이 사료는 열량 표기가 없어 보증성분으로 계산했어요)" : ""}.
                </p>
              )}
              <PetDaily energy={p.energy} asFed={ing.asFed} food={p.category.endsWith("food")} />
            </div>
            {caPRatio(p) && (
              <p className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 rounded-2xl bg-surface-2 px-3.5 py-3 text-[15px]">
                <span>
                  <b>칼슘 : 인</b> <span className="tabular">{caPRatio(p)!.toFixed(2)} : 1</span>
                </span>
                {p.category.startsWith("dog") && <span className="text-xs text-muted">강아지 권장(AAFCO) 1:1 ~ 2:1</span>}
              </p>
            )}
            {ing.other && (
              <p className="mt-4 rounded-2xl bg-surface-2 p-3.5 text-sm leading-relaxed">
                <b>기타 성분</b> {ing.other}
              </p>
            )}
          </PanelSection>
        ) : (
          <PanelSection title="영양 성분">
            <p className="rounded-2xl bg-surface-2 p-4 text-sm text-muted">
              {p.held ? "가져온 성분 수치 중 확인이 필요한 값이 있어 지금은 보여 드리지 않아요. 확인되면 업데이트할게요." : "성분표를 정리하고 있어요. 곧 업데이트할게요."}
            </p>
          </PanelSection>
        )}

        {ing && (["protein", "fat", "carbs"] as Key[]).some((k) => avg[k] !== undefined && ing.dryMatter[k] !== undefined) && (
          <PanelSection title={`${cat.name} 평균과 비교`} sub="수분 제외 기준, 성분표가 있는 같은 분류 상품의 평균">
            <ul className="space-y-4">
              {(["protein", "fat", "carbs"] as Key[]).map((k) => {
                const v = ing.dryMatter[k];
                const a = avg[k];
                if (v === undefined || a === undefined) return null;
                const diff = v - a;
                const max = Math.max(v, a, 1) * 1.15;
                return (
                  <li key={k}>
                    <div className="flex items-baseline justify-between text-[15px]">
                      <span className="font-bold">{LABEL[k]}</span>
                      <span className="tabular">
                        <b>{+v.toFixed(1)}%</b>
                        <span className={`ml-2 text-[13px] ${Math.abs(diff) < 1 ? "text-muted" : diff > 0 ? "text-brand" : "text-high"}`}>
                          평균 {+a.toFixed(1)}% · {Math.abs(diff) < 1 ? "비슷해요" : `${Math.abs(diff).toFixed(1)}%p ${diff > 0 ? "높아요" : "낮아요"}`}
                        </span>
                      </span>
                    </div>
                    <div className="relative mt-2 h-3 rounded-full bg-surface-2">
                      <div className="h-full rounded-full bg-brand" style={{ width: `${(v / max) * 100}%` }} />
                      <div className="absolute -top-1 h-5 w-[3px] rounded-full bg-ink" style={{ left: `${(a / max) * 100}%` }} title="평균" />
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
              <span className="inline-block h-3 w-[3px] rounded-full bg-ink" /> 분류 평균
            </p>
          </PanelSection>
        )}

        <ProductReviews productId={p.id} />

        {similar.length > 0 && (
          <PanelSection title="성분이 비슷한 사료" sub="수분 제외 단백질·지방·탄수화물이 가까운 순서예요">
            <ul className="divide-y divide-line">
              {similar.map(({ p: q, diff }) => (
                <li key={q.id} className="flex items-center gap-3 py-3">
                  <Link href={`/p/${q.id}/`} className="w-16 shrink-0 overflow-hidden rounded-xl">
                    <Thumb image={q.image} alt="" brand={q.brand} category={q.category} size="sm" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link href={`/p/${q.id}/`} className="block truncate text-[14px] font-bold">
                      {q.brand} {shortName(q)}
                    </Link>
                    <p className="mt-1 flex flex-wrap gap-1 text-[12px] font-semibold tabular">
                      {(
                        [
                          ["단백질", diff.protein],
                          ["지방", diff.fat],
                          ["탄수", diff.carbs],
                        ] as const
                      ).map(([k, d]) =>
                        d === null ? null : (
                          <span key={k} className="rounded-md bg-surface-2 px-1.5 py-0.5">
                            {k} {Math.abs(d) < 0.5 ? "비슷" : `${d > 0 ? "+" : "−"}${Math.abs(d).toFixed(1)}%p`}
                          </span>
                        ),
                      )}
                    </p>
                  </div>
                  <Link href={`/vs/${vsSlug(p, q)}/`} className="shrink-0 rounded-full border border-line px-3 py-2 text-xs font-bold hover:border-ink">
                    나란히 비교
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-1 text-xs text-muted">+/−는 이 사료보다 많고 적은 정도예요.</p>
          </PanelSection>
        )}

        {ing && ing.ingredients.length > 0 && (
          <PanelSection
            title={p.ingredientsOrdered ? "원료 구성" : "포함된 원료"}
            sub={p.ingredientsOrdered ? "원료는 많이 들어간 순서로 적혀 있어요" : "표기 순서가 아닐 수 있어서 순위는 보여 드리지 않아요"}
          >
            {p.allergens && p.allergens.length > 0 && (
              <div className="mb-4 rounded-2xl bg-butter-soft px-3.5 py-3">
                <p className="text-sm font-extrabold">알레르기 주의 원료</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {p.allergens.map((a) => (
                    <span key={a} className="rounded-full bg-surface px-2.5 py-1 text-[13px] font-bold">
                      {ALLERGEN_LABEL[a]}
                    </span>
                  ))}
                </div>
                <p className="mt-1.5 text-xs text-muted">원료 이름으로 찾은 거예요. 기름·지방 형태로 들어간 것도 포함해요.</p>
              </div>
            )}
            {p.ingredientsOrdered ? (
              <>
                <ol className="space-y-2">
                  {top.map((x, i) => (
                    <li key={x + i} className="flex items-center gap-3 rounded-2xl bg-surface-2 px-3.5 py-2.5 text-[15px]">
                      <NumBadge n={i + 1} size={28} fontSize={14} bg={i === 0 ? "var(--brand)" : "var(--surface)"} fg={i === 0 ? "#fff" : "var(--text)"} />
                      <span className="min-w-0">{x}</span>
                    </li>
                  ))}
                </ol>
                <details className="mt-3 rounded-2xl border border-line p-3.5 text-sm">
                  <summary className="cursor-pointer font-bold">전체 원료 {ing.ingredients.length}가지 보기</summary>
                  <p className="mt-2 leading-relaxed text-muted">{ing.ingredients.join(", ")}</p>
                </details>
                {p.additives && (
                  <details className="mt-2 rounded-2xl border border-line p-3.5 text-sm">
                    <summary className="cursor-pointer font-bold">첨가제 보기</summary>
                    <p className="mt-2 leading-relaxed text-muted">{p.additives}</p>
                  </details>
                )}
              </>
            ) : (
              <ul className="flex flex-wrap gap-1.5">
                {ing.ingredients.map((x, i) => (
                  <li key={x + i} className="rounded-full bg-surface-2 px-3 py-1.5 text-[13px]">
                    {x}
                  </li>
                ))}
              </ul>
            )}
            {p.grainFree && <p className="mt-3 text-xs text-muted">원료 목록에 쌀·밀·옥수수 같은 곡물이 없어 그레인프리로 표시했어요 (추정).</p>}
          </PanelSection>
        )}
      </div>

      {sameBrand.length > 0 && (
        <section className="border-t-[10px] border-surface-2 px-5 py-7">
          <h2 className="mb-3 text-[19px] font-extrabold tracking-tight">{p.brand}의 다른 제품</h2>
          <ProductGrid products={sameBrand} />
        </section>
      )}

      {others.length > 0 && (
        <section className="border-t-[10px] border-surface-2 px-5 py-7">
          <h2 className="text-[19px] font-extrabold tracking-tight">다른 {cat.name}</h2>
          <p className="mb-3 text-[13px] text-muted">옆으로 넘겨 보세요</p>
          <ProductRail products={others} />
        </section>
      )}

      <p className="border-t-[10px] border-surface-2 px-5 pt-6 text-xs leading-relaxed text-muted">
        {goods ? (
          "가격은 쿠팡 판매가를 매일 확인한 값이라 지금과 다를 수 있어요. 정확한 구성과 크기는 쿠팡 상품 페이지를 확인하세요."
        ) : (
          <>
            {p.ingredientNote ?? "성분 정보는 제품 상세페이지의 성분표를 옮겨 적은 것이에요."} 제품 리뉴얼에 따라 다를 수 있으니 정확한 내용은 제품 포장을 확인하세요.
            반려동물의 건강 상태에 맞는 사료는 수의사와 상담하세요.
          </>
        )}
      </p>

      {/* 높이 72px 고정: 휴대폰 비교함 바(CompareDock)가 이 위에 붙는다 */}
      <div className="sticky bottom-[calc(60px+env(safe-area-inset-bottom))] z-10 mt-6 flex h-[72px] items-center gap-2 border-t border-line bg-surface px-5">
        <PriceAlertButton productId={p.id} name={p.name} price={p.price?.current ?? null} />
        {canCompare(p) && <CompareToggle id={p.id} size="lg" className="shrink-0" />}
        <a
          href={p.link}
          target="_blank"
          rel="sponsored nofollow noopener"
          className="flex-1 rounded-2xl bg-[#e52528] py-3.5 text-center text-[15px] font-bold text-white"
        >
          {p.price ? "쿠팡에서 구매하기" : "쿠팡에서 가격 보기"}
        </a>
      </div>
    </article>
  );
}
