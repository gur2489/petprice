import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CATEGORIES, getCategoryProducts, getProduct, getProducts, type Product } from "@/lib/data";
import { ProductRail, NutrientChips } from "@/components/ProductCard";
import { Thumb } from "@/components/Thumb";
import { MacroBar, NutritionTable } from "@/components/NutritionTable";
import { CompareToggle, RecordView, SaveToggle } from "@/components/CompareButton";
import { NutritionGlance } from "@/components/NutritionGlance";
import { ProductGrid } from "@/components/ProductCard";
import { PriceChart } from "@/components/PriceChart";
import { VerdictCard } from "@/components/Verdict";
import { PriceTag, priceBadge } from "@/components/PriceTag";
import { getPriceHistory, koDate, MIN_DAYS_FOR_AVG, type PriceSummary } from "@/lib/prices";
import { MIN_DAYS_FOR_VERDICT } from "@/lib/stats";
import { won } from "@/lib/format";

export const dynamicParams = false;

export function generateStaticParams() {
  return getProducts().map((p) => ({ id: p.id }));
}

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = getProduct((await params).id);
  if (!p) return {};
  const dm = p.ing?.dryMatter;
  const summary = dm?.protein !== undefined ? ` 조단백질 ${dm.protein}%, 조지방 ${dm.fat ?? "-"}% (수분 제외).` : "";
  return {
    title: `${p.name} 성분·원료 분석`,
    description: `${p.name}의 영양 성분과 원료 구성을 확인하고 다른 ${CATEGORIES[p.category].kind}와 비교하세요.${summary}`,
    alternates: { canonical: `/p/${p.id}/` },
    openGraph: p.image ? { images: [p.image] } : undefined,
  };
}

function Card({ title, sub, children }: { title?: string; sub?: string; children: React.ReactNode }) {
  return (
    <section className="bg-surface px-4 py-5">
      {title && <h2 className="text-[17px] font-extrabold">{title}</h2>}
      {sub && <p className="mt-0.5 text-xs text-muted">{sub}</p>}
      <div className={title ? "mt-3" : ""}>{children}</div>
    </section>
  );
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
function PriceSection({ id, pr }: { id: string; pr: PriceSummary }) {
  const history = getPriceHistory(id).map(({ date, price }) => ({ date, price }));
  const badge = priceBadge(pr);
  const span = Math.min(pr.days, 90);
  return (
    <Card title="쿠팡 가격" sub={`${koDate(pr.asOf)} 쿠팡 기준이에요. 지금 가격과 다를 수 있어요.`}>
      <div className="flex flex-wrap items-end gap-x-2 gap-y-1 tabular">
        <p className="text-3xl font-black">{won(pr.current)}</p>
        {badge && <span className="mb-1 rounded-md bg-low-bg px-2 py-0.5 text-xs font-bold text-low">{badge}</span>}
      </div>
      <p className="mt-0.5 text-sm text-muted tabular">
        {[pr.unit && `${pr.unit.label} ${won(pr.unit.value)}`, pr.rocket && "로켓배송"].filter(Boolean).join(" · ")}
      </p>

      {pr.verdict !== "collecting" ? (
        <div className="mt-4">
          <VerdictCard verdict={pr.verdict} note={verdictNote(pr)} />
        </div>
      ) : (
        <p className="mt-4 rounded-xl bg-surface-2 p-3 text-sm text-muted">
          가격 기록 <b className="text-ink">{pr.days}일째</b>예요. {MIN_DAYS_FOR_VERDICT}일이 쌓이면 지금이 싼 때인지, {MIN_DAYS_FOR_AVG}일이 쌓이면 평균보다 얼마나 싼지 알려 드릴게요.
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
            <div key={k} className="rounded-xl bg-surface-2 px-2 py-2">
              <dt className="text-[11px] text-muted">{k}</dt>
              <dd className={`font-bold ${c}`}>{won(v)}</dd>
            </div>
          ))}
        </dl>
      )}

      <div className="mt-4">
        <PriceChart points={history} />
      </div>
    </Card>
  );
}

function CoupangButton({ href, className = "", label = "쿠팡에서 가격 보기" }: { href: string; className?: string; label?: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="sponsored nofollow noopener"
      className={`block rounded-xl bg-[#e52528] py-3.5 text-center font-bold text-white ${className}`}
    >
      {label}
    </a>
  );
}

export default async function ProductPage({ params }: Props) {
  const p = getProduct((await params).id);
  if (!p) notFound();
  const cat = CATEGORIES[p.category];
  const ing = p.ing;
  const avg = categoryAverage(p);
  const top = ing?.ingredients.slice(0, 5) ?? [];
  const sameBrand = getCategoryProducts(p.category).filter((q) => q.id !== p.id && q.brand === p.brand).slice(0, 6);
  const others = getCategoryProducts(p.category).filter((q) => q.id !== p.id && q.brand !== p.brand).slice(0, 10);

  return (
    <article className="space-y-2 pb-4">
      <RecordView id={p.id} />
      {/* 넓은 화면에서는 사진과 정보를 옆으로 놓는다 */}
      <div className="bg-surface md:flex md:items-start md:gap-6 md:p-6">
        <div className="md:w-[42%] md:shrink-0">
          <Thumb image={p.image} alt={p.name} brand={p.brand} category={p.category} size="lg" />
        </div>
        <div className="min-w-0 flex-1 space-y-3 px-4 py-5 md:p-0">
          <Link href={`/c/${p.category}/`} className="text-sm text-muted">
            {cat.name} ›
          </Link>
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">{p.brand ?? "브랜드 미상"}</p>
              <h1 className="mt-0.5 text-xl font-bold leading-snug">{p.name}</h1>
            </div>
            <SaveToggle id={p.id} className="-mr-2 shrink-0" />
          </div>
          {p.price && <PriceTag price={p.price} size="md" />}
          <NutrientChips p={p} size="md" />
          {(() => {
            const facts = [
              ["권장 연령", ing?.age],
              ["칼로리", p.kcal ? `${p.kcal.toLocaleString()} kcal/kg` : null],
              ["원산지", ing?.origin],
              ["용량", p.sizes],
            ].filter((x): x is [string, string] => !!x[1]);
            return facts.length ? (
              <dl className="grid grid-cols-2 gap-2 text-sm">
                {facts.map(([k, v]) => (
                  <div key={k} className={`rounded-xl bg-surface-2 px-3 py-2 ${k === "용량" ? "col-span-2" : ""}`}>
                    <dt className="text-xs text-muted">{k}</dt>
                    <dd className="font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
            ) : null;
          })()}
          {!p.price && <p className="text-[11px] text-muted">쿠팡 파트너스 링크입니다. 쿠팡 가격 변동 그래프는 준비 중이에요.</p>}
        </div>
      </div>

      {p.price && <PriceSection id={p.id} pr={p.price} />}


      {p.widget && (
        <Card title="쿠팡 판매 정보" sub="쿠팡이 제공하는 상품 정보예요 (쿠팡 파트너스)">
          <div className="flex justify-center">
            <iframe
              src={p.widget.src}
              width={p.widget.width}
              height={p.widget.height}
              frameBorder={0}
              scrolling="no"
              referrerPolicy="unsafe-url"
              title={`${p.name} 쿠팡 상품 정보`}
              className="max-w-full"
            />
          </div>
        </Card>
      )}

      {ing && (ing.dryMatter.protein !== undefined || ing.asFed.protein !== undefined) ? (
        <Card title="영양성분 한눈에" sub="사료끼리는 수분이 달라서 '수분 제외' 값으로 비교하는 게 정확해요">
          <NutritionGlance asFed={ing.asFed} dryMatter={ing.dryMatter} moisture={ing.asFed.moisture} />
          <div className="mt-5">
            <MacroBar ing={ing} />
          </div>
          <div className="mt-4">
            <NutritionTable ing={ing} />
          </div>
          {ing.other && (
            <p className="mt-3 rounded-xl bg-surface-2 p-3 text-sm">
              <b>기타 성분</b> {ing.other}
            </p>
          )}
        </Card>
      ) : (
        <Card title="영양 성분">
          <p className="rounded-xl bg-surface-2 p-4 text-sm text-muted">성분표를 정리하고 있어요. 곧 업데이트할게요.</p>
        </Card>
      )}

      {ing &&
        (["protein", "fat", "carbs"] as Key[]).some((k) => avg[k] !== undefined && ing.dryMatter[k] !== undefined) && (
          <Card title={`${cat.name} 평균과 비교`} sub="수분 제외 기준, 성분표가 있는 같은 분류 상품의 평균">
            <ul className="space-y-3">
              {(["protein", "fat", "carbs"] as Key[]).map((k) => {
                const v = ing.dryMatter[k];
                const a = avg[k];
                if (v === undefined || a === undefined) return null;
                const diff = v - a;
                const max = Math.max(v, a, 1) * 1.15;
                return (
                  <li key={k}>
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="font-semibold">{LABEL[k]}</span>
                      <span className="tabular">
                        <b>{+v.toFixed(1)}%</b>
                        <span className={`ml-2 text-xs ${Math.abs(diff) < 1 ? "text-muted" : diff > 0 ? "text-brand" : "text-high"}`}>
                          평균 {+a.toFixed(1)}% · {Math.abs(diff) < 1 ? "비슷해요" : `${Math.abs(diff).toFixed(1)}%p ${diff > 0 ? "높아요" : "낮아요"}`}
                        </span>
                      </span>
                    </div>
                    <div className="relative mt-1.5 h-2.5 rounded-full bg-surface-2">
                      <div className="h-full rounded-full bg-brand" style={{ width: `${(v / max) * 100}%` }} />
                      <div className="absolute -top-1 h-4.5 w-0.5 bg-ink" style={{ left: `${(a / max) * 100}%` }} title="평균" />
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}

      {ing && ing.ingredients.length > 0 && p.ingredientsOrdered && (
        <Card title="원료 구성" sub="원료는 많이 들어간 순서로 표기돼요">
          <p className="mb-2 text-sm font-semibold">주원료 TOP 5</p>
          <ol className="flex flex-wrap gap-2">
            {top.map((x, i) => (
              <li key={x + i} className="rounded-full bg-brand-soft px-3 py-1.5 text-sm">
                <b className="text-brand">{i + 1}</b> {x}
              </li>
            ))}
          </ol>
          <details className="mt-4 rounded-xl bg-surface-2 p-3 text-sm">
            <summary className="cursor-pointer font-semibold">전체 원료 {ing.ingredients.length}가지 보기</summary>
            <p className="mt-2 leading-relaxed text-muted">{ing.ingredients.join(", ")}</p>
          </details>
          {p.additives && (
            <details className="mt-2 rounded-xl bg-surface-2 p-3 text-sm">
              <summary className="cursor-pointer font-semibold">첨가제 보기</summary>
              <p className="mt-2 leading-relaxed text-muted">{p.additives}</p>
            </details>
          )}
          {p.grainFree && <p className="mt-3 text-xs text-muted">원료 목록에 쌀·밀·옥수수 같은 곡물이 없어 그레인프리로 표시했어요 (추정).</p>}
        </Card>
      )}

      {ing && ing.ingredients.length > 0 && !p.ingredientsOrdered && (
        <Card title="포함된 원료" sub="이 목록은 표기 순서가 아닐 수 있어서 주원료 순위는 보여 드리지 않아요">
          <ul className="flex flex-wrap gap-1.5">
            {ing.ingredients.map((x, i) => (
              <li key={x + i} className="rounded-full bg-surface-2 px-2.5 py-1 text-xs">
                {x}
              </li>
            ))}
          </ul>
          {p.grainFree && <p className="mt-3 text-xs text-muted">원료 목록에 쌀·밀·옥수수 같은 곡물이 없어 그레인프리로 표시했어요 (추정).</p>}
        </Card>
      )}


      {sameBrand.length > 0 && (
        <Card title="같은 브랜드 제품">
          <ProductGrid products={sameBrand} />
        </Card>
      )}

      {others.length > 0 && (
        <Card title={`다른 ${cat.name}`} sub="옆으로 넘겨 보세요">
          <ProductRail products={others} />
        </Card>
      )}

      <p className="px-4 py-3 text-xs leading-relaxed text-muted">
        {p.ingredientNote ?? "성분 정보는 제품 상세페이지의 성분표를 옮겨 적은 것이에요."} 제품 리뉴얼에 따라 다를 수 있으니
        정확한 내용은 제품 포장을 확인하세요. 반려동물의 건강 상태에 맞는 사료는 수의사와 상담하세요.
      </p>

      {/* 높이 72px 고정: 휴대폰 비교함 바(CompareDock)가 이 위에 붙는다 */}
      <div className="sticky bottom-[60px] z-10 flex h-[72px] items-center gap-2 border-t border-line bg-surface/95 px-4 backdrop-blur lg:bottom-0">
        {ing && <CompareToggle id={p.id} size="lg" className="shrink-0" />}
        <CoupangButton href={p.link} className="flex-1" label={p.price ? "쿠팡에서 구매하기" : undefined} />
      </div>
    </article>
  );
}
