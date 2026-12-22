import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CATEGORIES, type Product } from "@/lib/data";
import { per1000kcal } from "@/lib/energy";
import { ALLERGEN_LABEL, josa } from "@/lib/allergens";
import { STAGE_LABEL } from "@/lib/lifestage";
import { caPRatio, parseVs, shortName, vsPairs, vsSlug } from "@/lib/similar";
import { Thumb } from "@/components/Thumb";
import { NumBadge } from "@/components/NumBadge";
import { AddBothButton } from "@/components/AddBothButton";
import { ShareButtons } from "@/components/KakaoShare";

// 주소: /vs/ (비교 모음), /vs/아이디A-vs-아이디B/ (두 사료 비교)
export const dynamicParams = false;

export function generateStaticParams() {
  return [{ pair: [] }, ...vsPairs().map(([a, b]) => ({ pair: [vsSlug(a, b)] }))];
}

type Props = { params: Promise<{ pair?: string[] }> };

const label = (p: Product) => `${p.brand ?? ""} ${shortName(p)}`.trim();
const pct = (v: number | undefined) => (v === undefined ? "-" : `${Math.round(v * 10) / 10}%`);
const nums = (a: Product, b: Product) => {
  const x = a.ing?.dryMatter, y = b.ing?.dryMatter;
  return x && y ? ` 단백질 ${pct(x.protein)} vs ${pct(y.protein)}, 지방 ${pct(x.fat)} vs ${pct(y.fat)}.` : "";
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).pair?.[0];
  if (!slug) return { title: "사료 성분 비교 모음", description: "많이 비교하는 강아지·고양이 사료를 수분을 뺀 기준으로 나란히 비교했어요.", alternates: { canonical: "/vs/" } };
  const pair = parseVs(slug);
  if (!pair) return {};
  const [a, b] = pair;
  return {
    title: `${label(a)} vs ${label(b)} 성분 비교`,
    // 이름이 같은 변형 상품끼리는 설명문이 겹쳐서(네이버 SEO 진단) 수분 제외 단백질·지방 수치를 함께 적는다
    description: `${label(a)}와(과) ${label(b)}의 단백질·지방·탄수화물(수분 제외), 칼로리, 주의 원료를 나란히 비교했어요.${nums(a, b)}`,
    alternates: { canonical: `/vs/${slug}/` },
    // 같은 틀에 숫자만 다른 페이지가 많고 상품이 바뀌면 사라져서 검색에는 올리지 않는다 (2026-12-22)
    robots: { index: false, follow: true },
    openGraph: { images: [{ url: `/og/vs/${slug}.png`, width: 1200, height: 630 }] },
  };
}

const SERIES = ["var(--s1)", "var(--s2)"];
const r1 = (v: number) => +v.toFixed(1);

/** 두 사료의 차이를 문장으로 (좋고 나쁨이 아니라 사실만) */
function summary(a: Product, b: Product): string[] {
  const out: string[] = [];
  const da = a.ing!.dryMatter;
  const db = b.ing!.dryMatter;
  // 문장에서 부르는 이름: 브랜드가 다르면 브랜드, 같으면 번호
  const names = a.brand && b.brand && a.brand !== b.brand ? [a.brand, b.brand] : ["1번 사료", "2번 사료"];
  for (const [k, name] of [
    ["protein", "단백질"],
    ["fat", "지방"],
    ["carbs", "탄수화물"],
  ] as const) {
    const x = da[k];
    const y = db[k];
    if (x === undefined || y === undefined) continue;
    const d = x - y;
    if (Math.abs(d) < 1) out.push(`${name}은 두 사료가 비슷해요 (${r1(x)}% · ${r1(y)}%)`);
    else out.push(`${name}은 ${josa(names[d > 0 ? 0 : 1], "이/가")} ${r1(Math.abs(d))}%p 더 많아요`);
  }
  if (a.kcal && b.kcal && Math.abs(a.kcal - b.kcal) >= 100)
    out.push(`칼로리는 ${josa(names[a.kcal > b.kcal ? 0 : 1], "이/가")} kg당 ${Math.abs(a.kcal - b.kcal).toLocaleString()}kcal 더 높아요`);
  const onlyA = (a.allergens ?? []).filter((x) => b.allergens && !b.allergens.includes(x));
  const onlyB = (b.allergens ?? []).filter((x) => a.allergens && !a.allergens.includes(x));
  if (onlyA.length) out.push(`${names[0]}에만 든 주의 원료: ${onlyA.map((x) => ALLERGEN_LABEL[x]).join("·")}`);
  if (onlyB.length) out.push(`${names[1]}에만 든 주의 원료: ${onlyB.map((x) => ALLERGEN_LABEL[x]).join("·")}`);
  if (a.grainFree !== b.grainFree) {
    const n = names[a.grainFree ? 0 : 1];
    // 받침이 있으면 '이에요', 없으면 '예요' (josa 의 결과 끝 글자로 판단)
    out.push(`그레인프리는 ${n}${josa(n, "이/가").endsWith("이") ? "이에요" : "예요"}`);
  }
  return out;
}

function Row({ label: name, a, b, unit = "%", max }: { label: string; a?: number | null; b?: number | null; unit?: string; max?: number }) {
  const vals = [a, b];
  const m = max ?? Math.max(...vals.map((v) => v ?? 0), 1);
  return (
    <div className="py-3.5">
      <p className="mb-2 text-[15px] font-extrabold">{name}</p>
      {vals.map((v, i) => (
        <div key={i} className="mt-1.5 flex items-center gap-2.5">
          <NumBadge n={i + 1} bg={SERIES[i]} fontSize={11} />
          <span className="h-3 flex-1 overflow-hidden rounded-full bg-surface-2">
            {typeof v === "number" && <span className="block h-full rounded-full" style={{ width: `${Math.max((v / m) * 100, 2)}%`, background: SERIES[i] }} />}
          </span>
          <span className="w-[84px] text-right text-[15px] font-bold tabular">{typeof v === "number" ? `${unit === "%" ? r1(v) : v.toLocaleString()}${unit}` : "-"}</span>
        </div>
      ))}
    </div>
  );
}

function Index() {
  const pairs = vsPairs();
  return (
    <div className="px-5 py-6">
      <h1 className="text-[26px] font-black tracking-tight">사료 성분 비교 모음</h1>
      <p className="mt-1 text-sm text-muted">성분이 비슷하거나 같은 브랜드라 많이 비교하는 사료끼리 모았어요.</p>
      <ul className="mt-4 divide-y divide-line">
        {pairs.map(([a, b]) => (
          <li key={vsSlug(a, b)}>
            <Link href={`/vs/${vsSlug(a, b)}/`} className="flex items-center gap-3 py-3.5">
              <div className="flex -space-x-3">
                {[a, b].map((p) => (
                  <div key={p.id} className="w-12 overflow-hidden rounded-xl ring-2 ring-bg">
                    <Thumb image={p.image} alt="" brand={p.brand} category={p.category} size="sm" />
                  </div>
                ))}
              </div>
              <p className="min-w-0 flex-1 text-[14px] leading-snug">
                <b>{label(a)}</b> <span className="text-brand">vs</span> <b>{label(b)}</b>
              </p>
              <span className="text-muted" aria-hidden>
                ›
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {!pairs.length && <p className="py-10 text-center text-sm text-muted">상품이 늘어나면 비교 페이지가 자동으로 생겨요.</p>}
    </div>
  );
}

export default async function VsPage({ params }: Props) {
  const slug = (await params).pair?.[0];
  if (!slug) return <Index />;
  const pair = parseVs(slug);
  if (!pair) notFound();
  const [a, b] = pair;
  const da = a.ing!.dryMatter;
  const db = b.ing!.dryMatter;
  const ratio = [caPRatio(a), caPRatio(b)];
  const others = vsPairs().filter(([x, y]) => vsSlug(x, y) !== slug && [x.id, y.id].some((id) => id === a.id || id === b.id)).slice(0, 6);

  return (
    <article className="pb-8">
      <div className="px-5 pt-5">
        <Link href="/vs/" className="-mx-1 inline-block px-1 py-1.5 text-[13px] font-semibold text-muted">
          성분 비교 모음 ›
        </Link>
        <h1 className="mt-1 text-[22px] leading-snug font-black tracking-tight">
          {label(a)} <span className="text-brand">vs</span> {label(b)}
        </h1>
        <p className="mt-1 text-[13px] text-muted">{CATEGORIES[a.category].name} · 수분을 뺀 기준으로 나란히 비교했어요</p>

        <div className="mt-4 grid grid-cols-2 gap-2">
          {[a, b].map((p, i) => (
            <Link key={p.id} href={`/p/${p.id}/`} className="rounded-2xl border-t-4 bg-surface-2 p-3" style={{ borderTopColor: SERIES[i] }}>
              <NumBadge n={i + 1} bg={SERIES[i]} fontSize={11} label={`${i + 1}번 사료`} />
              <div className="mx-auto mt-1 max-w-[120px]">
                <Thumb image={p.image} alt={p.name} brand={p.brand} category={p.category} size="md" />
              </div>
              <p className="mt-2 text-sm font-extrabold">{p.brand}</p>
              <p className="line-clamp-2 text-xs leading-snug text-muted">{p.name}</p>
            </Link>
          ))}
        </div>

        <ul className="mt-5 space-y-1.5 rounded-2xl bg-brand-soft p-4 text-[14px] leading-snug">
          <li className="mb-1 text-sm font-extrabold text-brand">한눈에 보는 차이</li>
          {summary(a, b).map((s) => (
            <li key={s} className="flex gap-1.5">
              <span className="text-brand">·</span>
              {s}
            </li>
          ))}
        </ul>
      </div>

      <section className="mt-6 border-t-[10px] border-surface-2 px-5 py-5">
        <h2 className="text-[19px] font-extrabold tracking-tight">성분 (수분 제외)</h2>
        <div className="divide-y divide-line">
          <Row label="단백질" a={da.protein} b={db.protein} />
          <Row label="지방" a={da.fat} b={db.fat} />
          <Row label="탄수화물 (추정)" a={da.carbs} b={db.carbs} />
          <Row label="조섬유" a={da.fiber} b={db.fiber} />
          <Row label="조회분" a={da.ash} b={db.ash} />
          <Row label="칼슘" a={da.calcium} b={db.calcium} />
          <Row label="인" a={da.phosphorus} b={db.phosphorus} />
          <Row label="칼로리 (kcal/kg)" a={a.energy?.kcal} b={b.energy?.kcal} unit="" />
        </div>
        {[a, b].some((p) => p.energy?.calculated) && (
          <p className="mt-1 text-xs text-muted">
            {[a, b].map((p, i) => (p.energy?.calculated ? `${i + 1}번` : null)).filter(Boolean).join("·")} 사료는 열량 표기가 없어 보증성분으로 계산했어요.
          </p>
        )}

        <dl className="mt-2 divide-y divide-line rounded-2xl bg-surface-2 px-4 text-[14px]">
          {(
            [
              ["칼슘 : 인", ratio.map((x) => (x ? `${x.toFixed(2)} : 1` : "-"))],
              ["대상 연령", [a, b].map((p) => (p.stages.length ? p.stages.map((s) => STAGE_LABEL[s]).join(", ") : "-"))],
              ["그레인프리", [a, b].map((p) => (p.grainFree ? "예" : "아니오"))],
              ["주의 원료", [a, b].map((p) => (p.allergens === null ? "정보 없음" : p.allergens.length ? p.allergens.map((x) => ALLERGEN_LABEL[x]).join("·") : "없음"))],
            ] as [string, string[]][]
          ).map(([k, v]) => (
            <div key={k} className="py-3">
              <dt className="text-xs font-bold text-muted">{k}</dt>
              <dd className="mt-1 grid grid-cols-2 gap-2">
                {v.map((x, i) => (
                  <span key={i} className="flex items-start gap-1.5">
                    <NumBadge n={i + 1} size={16} fontSize={9} bg={SERIES[i]} className="mt-0.5" />
                    {x}
                  </span>
                ))}
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-xs leading-relaxed text-muted">성분은 많고 적음이 곧 좋고 나쁨은 아니에요. 아이의 나이·체형·건강에 맞는지가 중요해요.</p>
      </section>

      <section className="border-t-[10px] border-surface-2 px-5 py-5">
        <h2 className="text-[19px] font-extrabold tracking-tight">같은 열량(1,000kcal)당</h2>
        <p className="mt-1 text-[13px] text-muted">열량이 다른 사료를 같은 열량만큼 먹였을 때 든 양이에요.</p>
        <div className="divide-y divide-line">
          {(
            [
              ["단백질", "protein"],
              ["지방", "fat"],
              ["탄수화물 (추정)", "carbs"],
            ] as const
          ).map(([label, k]) => (
            <Row key={k} label={label} unit="g" a={per1000kcal(a.ing?.asFed[k], a.energy?.kcal)} b={per1000kcal(b.ing?.asFed[k], b.energy?.kcal)} />
          ))}
        </div>
      </section>


      <div className="space-y-2 px-5">
        <AddBothButton ids={[a.id, b.id]} />
        <div className="grid grid-cols-2 gap-2">
          {[a, b].map((p, i) => (
            <a key={p.id} href={p.link} target="_blank" rel="sponsored nofollow noopener" className="rounded-2xl bg-[#e52528] py-3 text-center text-sm font-bold text-white">
              {i + 1}번 쿠팡에서 보기
            </a>
          ))}
        </div>
        <ShareButtons
          kind="vs"
          path={`/vs/${vsSlug(a, b)}/`}
          image={`/og/vs/${vsSlug(a, b)}.png`}
          title={`${label(a)} vs ${label(b)}`}
          description="수분을 뺀 단백질·지방·탄수화물을 나란히 비교했어요"
        />
      </div>

      {others.length > 0 && (
        <section className="mt-8 border-t-[10px] border-surface-2 px-5 pt-6">
          <h2 className="text-[19px] font-extrabold tracking-tight">함께 많이 비교하는 사료</h2>
          <ul className="mt-2 divide-y divide-line">
            {others.map(([x, y]) => (
              <li key={vsSlug(x, y)}>
                <Link href={`/vs/${vsSlug(x, y)}/`} className="flex items-center justify-between gap-2 py-3 text-[14px]">
                  <span>
                    <b>{label(x)}</b> <span className="text-brand">vs</span> <b>{label(y)}</b>
                  </span>
                  <span className="text-muted" aria-hidden>
                    ›
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
