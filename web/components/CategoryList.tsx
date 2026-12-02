import Link from "next/link";
import { CATEGORIES, PAGE_SIZE, categoryKind, sortKeysFor, sortLabel, sortedCategoryProducts, unlistedFoods, type CategoryKey, type SortKey } from "@/lib/data";
import { hasAnyPrice, lastCollected, lastCollectedLabel } from "@/lib/prices";
import { coupangCategoryLink } from "@/lib/coupang";
import { ProductRow } from "./ProductRow";
import { AllergyFilterList } from "./AllergyFilter";
import { availableConds, facetsOf } from "@/lib/filter-conds";
import { DragRail } from "./DragRail";
import { SpeciesTiles } from "./SpeciesTiles";

export function categoryHref(category: CategoryKey, sort: SortKey, page = 1): string {
  const base = sort === "popular" ? `/c/${category}/` : `/c/${category}/s/${sort}/`;
  return page === 1 ? base : `${base}${page}/`;
}

export function pageCount(category: CategoryKey, sort: SortKey): number {
  return Math.max(1, Math.ceil(sortedCategoryProducts(category, sort).length / PAGE_SIZE));
}

/** 성분 정보를 아직 못 구한 사료 목록 주소 */
export function unlistedHref(category: CategoryKey, page = 1): string {
  return page === 1 ? `/c/${category}/unlisted/` : `/c/${category}/unlisted/${page}/`;
}

export function unlistedPageCount(category: CategoryKey): number {
  return Math.ceil(unlistedFoods(category).length / PAGE_SIZE);
}

const SORT_NOTE: Record<SortKey, string> = {
  popular: "성분표를 확인한 상품부터 보여 드려요.",
  "low-price": "쿠팡 판매가가 낮은 순이에요.",
  "unit-price": "용량이 달라도 비교할 수 있게 100g당 가격이 낮은 순이에요.",
  protein: "수분을 뺀 기준으로 단백질 함량이 높은 순이에요.",
  "low-fat": "수분을 뺀 기준으로 지방 함량이 낮은 순이에요.",
  "low-carb": "수분을 뺀 기준으로 탄수화물(추정)이 낮은 순이에요.",
  "grain-free": "원료 목록에 곡물이 없는 상품이에요 (추정).",
};

export function CategoryList({ category, sort, page }: { category: CategoryKey; sort: SortKey; page: number }) {
  const all = sortedCategoryProducts(category, sort);
  const pages = Math.max(1, Math.ceil(all.length / PAGE_SIZE));
  const items = all.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const coupang = coupangCategoryLink(category);
  const kind = categoryKind(category);
  const note =
    sort === "unit-price" && kind === "supplement"
      ? "용량이 달라도 비교할 수 있게 1g당 가격이 낮은 순이에요."
      : sort === "popular" && kind === "goods"
        ? "쿠팡에서 많이 찾는 상품을 모았어요."
        : sort === "popular" && kind === "treat"
          ? "성분표를 확인한 간식부터 보여 드려요."
          : SORT_NOTE[sort];
  const collected = hasAnyPrice() ? lastCollected() : null;
  const from = Math.max(1, Math.min(page - 2, pages - 4));
  const nums = Array.from({ length: Math.min(5, pages) }, (_, i) => from + i);
  const nav = pages > 1 ? <Pager href={(n) => categoryHref(category, sort, n)} page={page} pages={pages} nums={nums} /> : null;
  const unlisted = unlistedFoods(category).length;
  // 조건 칩은 분류 전체에서 맞는 상품이 있는 것만 보인다 (거르기도 분류 전체에서 한다)
  const conds = kind === "goods" ? [] : availableConds(sortedCategoryProducts(category, "popular"));

  return (
    <div className="min-h-full">
      <SpeciesTiles category={category} count={all.length} />

      <div className="sticky top-[97px] z-10 bg-bg">
        <DragRail className="flex gap-2 overflow-x-auto px-5 py-2.5">
        {sortKeysFor(category).map((s) => (
          <Link
            key={s}
            href={categoryHref(category, s)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm ${s === sort ? "bg-accent font-bold text-on-accent" : "bg-surface-2 font-semibold text-muted"}`}
          >
            {sortLabel(s, category)}
          </Link>
        ))}
        </DragRail>
      </div>

      <div className="space-y-2 px-5 py-3">
        <p className="text-xs text-muted">
          <b className="text-ink">{sortLabel(sort, category)}</b> · {note}
          {collected && ` 가격은 몇 시간마다 쿠팡에서 다시 확인해요 (마지막 확인 ${lastCollectedLabel()}). 쿠팡 가격은 수시로 바뀌어 지금과 다를 수 있어요.`}
        </p>

        {items.length && kind === "goods" ? (
          // 용품은 알레르기·연령 필터가 맞지 않아 목록만 보여 준다
          <div className="divide-y divide-line">
            {items.map((p) => (
              <ProductRow key={p.id} p={p} />
            ))}
          </div>
        ) : items.length ? (
          <AllergyFilterList
            young={category.startsWith("dog") ? "퍼피" : "키튼"}
            noun={kind === "treat" ? "간식" : kind === "supplement" ? "영양제" : "사료"}
            dataUrl={`/list-data/${category}.json`}
            sort={sort}
            available={conds}
            footer={nav}
            items={items.map((p) => ({
              id: p.id,
              allergens: p.allergens,
              facets: facetsOf(p),
              node: <ProductRow p={p} />,
            }))}
          />
        ) : (
          <div className="rounded-2xl bg-surface p-6 text-center text-sm text-muted">
            {sortedCategoryProducts(category, "popular").length
              ? "아직 이 조건에 맞는 상품이 없어요."
              : `${CATEGORIES[category].name}은 준비 중이에요. 매일 조금씩 상품을 추가하고 있어요.`}
            <div className="mt-4">
              <Link href={`/c/${category.startsWith("dog") ? "dog" : "cat"}-food/`} className="rounded-full bg-brand px-4 py-2 font-bold text-white">
                {CATEGORIES[category].species} 사료 보러 가기
              </Link>
            </div>
          </div>
        )}

        {/* 성분 수치를 아직 못 구한 사료는 목록에서 빼고 여기로 모은다 (2026-12-02) */}
        {unlisted > 0 && (
          <Link href={unlistedHref(category)} className="flex items-center gap-3 rounded-2xl bg-surface-2 px-4 py-3">
            <span className="min-w-0 flex-1">
              <b className="block text-[14px]">성분 정보를 아직 못 구한 {CATEGORIES[category].name} {unlisted}개</b>
              <span className="block text-[12px] text-muted">성분 비교가 안 돼서 목록에서 따로 모았어요. 가격은 볼 수 있어요.</span>
            </span>
            <span className="text-muted" aria-hidden>
              ›
            </span>
          </Link>
        )}

        {coupang && (
          <a
            href={coupang}
            target="_blank"
            rel="sponsored nofollow noopener"
            className="flex items-center justify-between rounded-2xl bg-[#e52528] px-4 py-3 text-white"
          >
            <span className="font-bold">쿠팡에서 {CATEGORIES[category].name} 더 보기</span>
            <span aria-hidden>›</span>
          </a>
        )}
      </div>

      {/* 거를 수 있는 목록(사료·간식·영양제)은 페이지 번호를 목록 안에서 보여 주고, 거르는 동안 숨긴다 (AllergyFilterList footer) */}
      {(kind === "goods" || !items.length) && nav}
    </div>
  );
}

function Pager({ href, page, pages, nums }: { href: (n: number) => string; page: number; pages: number; nums: number[] }) {
  return (
        <nav className="flex items-center justify-center gap-1.5 px-4 pb-8 tabular">
          {page > 1 && (
            <Link href={href(page - 1)} className="rounded-lg px-3 py-2 text-sm text-muted">
              ‹ 이전
            </Link>
          )}
          {nums.map((n) => (
            <Link
              key={n}
              href={href(n)}
              className={`min-w-9 rounded-lg px-2 py-2 text-center text-sm ${n === page ? "bg-ink font-bold text-bg" : "text-muted"}`}
            >
              {n}
            </Link>
          ))}
          {page < pages && (
            <Link href={href(page + 1)} className="rounded-lg px-3 py-2 text-sm text-muted">
              다음 ›
            </Link>
          )}
        </nav>
  );
}

/** 성분 정보를 아직 못 구한 사료 (사료 목록에서 뺀 상품) */
export function UnlistedList({ category, page }: { category: CategoryKey; page: number }) {
  const all = unlistedFoods(category);
  const pages = Math.max(1, Math.ceil(all.length / PAGE_SIZE));
  const items = all.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const from = Math.max(1, Math.min(page - 2, pages - 4));
  const nums = Array.from({ length: Math.min(5, pages) }, (_, i) => from + i);
  const name = CATEGORIES[category].name;
  return (
    <div className="min-h-full">
      <SpeciesTiles category={category} count={all.length} />
      <div className="space-y-2 px-5 py-3">
        <Link href={`/c/${category}/`} className="-mx-1 inline-block px-1 py-1 text-[13px] font-semibold text-muted">
          ‹ {name} 목록으로
        </Link>
        <h2 className="text-[19px] font-extrabold tracking-tight">
          성분 정보를 아직 못 구한 {name} <span className="text-sm font-semibold text-muted">{all.length}개</span>
        </h2>
        <p className="text-[13px] leading-relaxed text-muted">
          브랜드 공식 홈페이지나 판매처에서 성분표를 글자로 찾지 못한 상품이에요. 성분 비교는 할 수 없지만 가격은 볼 수 있어요. 성분을 찾으면 자동으로 {name} 목록에 들어가요.
        </p>
        <div className="divide-y divide-line">
          {items.map((p) => (
            <ProductRow key={p.id} p={p} />
          ))}
        </div>
      </div>
      {pages > 1 && <Pager href={(n) => unlistedHref(category, n)} page={page} pages={pages} nums={nums} />}
    </div>
  );
}
