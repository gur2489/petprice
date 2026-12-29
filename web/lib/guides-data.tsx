// 멍냥밥에 모인 성분·가격 데이터로 쓴 가이드.
// 수치는 빌드할 때마다 지금 데이터로 다시 계산한다 (글 속 숫자를 손으로 적지 않는다).
// 표본이 적으면 결론 문장 대신 '아직 적다'고 쓴다.

import Link from "next/link";
import type { Guide } from "./guides";
import { getAllActiveProducts, getProducts, hasNutrients, type Product } from "./data";
import { getPriceHistory, koDate, lastCollected } from "./prices";
import { Box, H, P, Table, UL } from "./guide-ui";

const UPDATED = "2026-12-29";

type Species = "dog" | "cat";
const FOOD = { dog: "dog-food", cat: "cat-food" } as const;
const NAME: Record<Species, string> = { dog: "강아지", cat: "고양이" };
/** 결론 문장을 쓰려면 한 묶음에 최소 이만큼은 있어야 한다 */
const MIN_N = 8;

type Q = { n: number; p25: number; med: number; p75: number };
function quart(values: (number | undefined | null)[]): Q | null {
  const s = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v)).sort((a, b) => a - b);
  if (!s.length) return null;
  const at = (f: number) => s[Math.round((s.length - 1) * f)];
  return { n: s.length, p25: at(0.25), med: at(0.5), p75: at(0.75) };
}
const f1 = (v: number) => (Math.round(v * 10) / 10).toLocaleString("ko-KR");
const int = (v: number) => Math.round(v).toLocaleString("ko-KR");
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

function asOf(): string {
  const d = lastCollected();
  return d ? `${d.slice(0, 4)}년 ${koDate(d)}` : "최근";
}

/** 성분표가 있고, 자동 검사에서 보류되지 않았고, 수분이 14% 이하로 적힌 건사료 (대표 상품만) */
function dryFoods(sp: Species): Product[] {
  return getProducts().filter((p) => {
    if (p.category !== FOOD[sp] || p.held || !hasNutrients(p)) return false;
    const m = p.ing?.asFed.moisture;
    return m !== undefined && m <= 14 && p.ing?.dryMatter.protein !== undefined;
  });
}

const dm = (p: Product, k: "protein" | "fat" | "carbs" | "fiber" | "ash") => p.ing?.dryMatter[k];

function ProductLinks({ items, note }: { items: Product[]; note?: (p: Product) => string }) {
  return (
    <ul className="space-y-1.5">
      {items.map((p) => (
        <li key={p.id}>
          <Link href={`/p/${p.id}/`} className="block rounded-xl bg-surface p-3 text-sm ring-1 ring-line hover:ring-brand">
            <b>{p.name}</b>
            {note && <span className="mt-0.5 block text-xs text-muted">{note(p)}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Basis({ n, what }: { n: number; what: string }) {
  return (
    <p className="text-xs text-muted">
      {asOf()} 기준, {what} {int(n)}종. 같은 제품의 다른 용량은 하나로 셌고, 성분 수치를 자동 검사에서 보류한 상품은 뺐어요.
    </p>
  );
}

/* ───────── 1·2. 강아지·고양이 건사료 성분 분포 ───────── */

const AAFCO: Record<Species, { adult: [number, number]; growth: [number, number]; adultName: string; growthName: string }> = {
  dog: { adult: [18, 5.5], growth: [22.5, 8.5], adultName: "성견(유지기)", growthName: "성장기(퍼피)·임신·수유기" },
  cat: { adult: [26, 9], growth: [30, 9], adultName: "성묘(유지기)", growthName: "성장기(키튼)·임신·수유기" },
};

function FoodProfile({ sp }: { sp: Species }) {
  const ps = dryFoods(sp);
  if (ps.length < 20) return <P>아직 비교할 사료가 충분히 모이지 않았어요. 성분표가 더 모이면 이 글이 자동으로 채워져요.</P>;
  const rows: [string, Q | null, string][] = [
    ["단백질", quart(ps.map((p) => dm(p, "protein"))), "%"],
    ["지방", quart(ps.map((p) => dm(p, "fat"))), "%"],
    ["탄수화물(추정)", quart(ps.map((p) => dm(p, "carbs"))), "%"],
    ["조섬유", quart(ps.map((p) => dm(p, "fiber"))), "%"],
    ["조회분", quart(ps.map((p) => dm(p, "ash"))), "%"],
  ];
  const kcal = quart(ps.map((p) => p.energy?.kcal));
  const a = AAFCO[sp];
  const prot = ps.filter((p) => dm(p, "protein") !== undefined);
  const fat = ps.filter((p) => dm(p, "fat") !== undefined);
  const belowAdultP = prot.filter((p) => dm(p, "protein")! < a.adult[0]).length;
  const belowGrowthP = prot.filter((p) => dm(p, "protein")! < a.growth[0]).length;
  const belowAdultF = fat.filter((p) => dm(p, "fat")! < a.adult[1]).length;
  const caP = ps
    .map((p) => [p.ing!.asFed.calcium, p.ing!.asFed.phosphorus])
    .filter((x): x is [number, number] => !!x[0] && !!x[1])
    .map(([c, ph]) => c / ph);
  const caQ = quart(caP);
  const inRange = caP.filter((r) => r >= 1 && r <= 2).length;
  // 같은 제품이 판매처만 달리 따로 등록된 경우가 있어, 브랜드·단백질·지방이 같으면 하나만 보여 준다
  const seen = new Set<string>();
  const top = [...prot]
    .sort((x, y) => dm(y, "protein")! - dm(x, "protein")!)
    .filter((p) => {
      const k = `${p.brand}|${dm(p, "protein")}|${dm(p, "fat")}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, 3);
  const name = NAME[sp];

  return (
    <>
      <P>
        사료를 고를 때 &lsquo;단백질 30%면 높은 건가?&rsquo;가 가장 헷갈려요. 기준이 없으면 숫자만 봐서는 알 수 없죠. 그래서 멍냥밥에 성분표가 등록된 {name} 건사료{" "}
        <b>{int(ps.length)}종</b>을 모아, 수분을 뺀 기준으로 줄을 세워 봤어요.
      </P>
      <Basis n={ps.length} what={`수분이 14% 이하로 적힌 ${name} 건사료`} />
      <H>보통 사료는 이 정도예요</H>
      <Table
        head={["수분 제외", "하위 25%", "가운데 값", "상위 25%"]}
        rows={[
          ...rows.filter((r) => r[1] && r[1].n >= MIN_N).map(([label, q, u]) => [label, `${f1(q!.p25)}${u}`, <b key="m">{`${f1(q!.med)}${u}`}</b>, `${f1(q!.p75)}${u}`]),
          ...(kcal && kcal.n >= MIN_N ? [["열량(포장 기준, kcal/kg)", int(kcal.p25), <b key="m">{int(kcal.med)}</b>, int(kcal.p75)]] : []),
        ]}
      />
      <P>
        <b>가운데 값</b>은 사료를 낮은 순서로 줄 세웠을 때 한가운데 있는 사료의 값이에요. 절반은 이보다 높고 절반은 낮아요. <b>하위 25%</b>보다 낮으면 낮은 편,{" "}
        <b>상위 25%</b>보다 높으면 높은 편이라고 보면 돼요. 예를 들어 단백질이 {f1(rows[0][1]!.p75)}%를 넘는 {name} 건사료는 이 목록에서 위쪽 4분의 1에 들어요.
      </P>
      <Box>
        포장에 적힌 숫자가 아니라 <b>수분을 뺀 값</b>이라서, 포장의 단백질 숫자보다 조금 커요. 내 사료도 같은 방법으로 바꿔야 이 표와 비교할 수 있어요. 계산법은{" "}
        <Link href="/guide/dry-matter/" className="font-bold text-brand">
          수분을 빼고 비교해야 하는 이유
        </Link>
        에 있어요. 멍냥밥 상품 페이지에는 수분 제외 값이 이미 계산돼 있어요.
      </Box>

      <H>최소 영양 기준과 비교하면</H>
      <P>
        미국사료협회(AAFCO)의 {name} 사료 영양 기준은 수분을 뺀 기준으로 단백질과 지방의 최소량을 정해 두었어요. {a.adultName} 기준은 단백질 {a.adult[0]}%·지방 {a.adult[1]}% 이상,{" "}
        {a.growthName} 기준은 단백질 {a.growth[0]}%·지방 {a.growth[1]}% 이상이에요. 이 숫자는 1kg에 4,000kcal인 사료를 가정한 값이에요.
      </P>
      <UL>
        <li>
          단백질이 {a.adultName} 최소 기준보다 낮은 사료: <b>{int(belowAdultP)}종</b> / {int(prot.length)}종
        </li>
        <li>
          지방이 {a.adultName} 최소 기준보다 낮은 사료: <b>{int(belowAdultF)}종</b> / {int(fat.length)}종
        </li>
        <li>
          단백질이 성장기 최소 기준보다 낮은 사료: <b>{int(belowGrowthP)}종</b> / {int(prot.length)}종
        </li>
      </UL>
      <P>
        성장기 기준보다 단백질이 낮은 사료가 있다고 해서 문제가 있는 건 아니에요. 성견·성묘용으로 만든 사료라면 성장기 기준을 맞출 필요가 없어요. 다만 어린 아이에게 먹일
        사료라면 포장에 성장기용 또는 전연령용이라고 적혀 있는지 꼭 확인하세요.
      </P>
      <Box>
        이 비교는 대략적인 확인용이에요. 성분표 숫자는 최소·최대 보증치라 실제 함량과 다를 수 있고, 열량이 4,000kcal/kg보다 낮은 사료는 기준도 그만큼 낮아져요. AAFCO는
        미국 단체의 권장 기준이고, 국내 사료 등록 기준과 같은 것은 아니에요.
      </Box>

      {sp === "dog" && caQ && caQ.n >= MIN_N && (
        <>
          <H>칼슘과 인의 비율</H>
          <P>
            AAFCO 강아지 기준은 칼슘과 인의 비율을 1:1에서 2:1 사이로 권해요. 칼슘과 인이 모두 적힌 {int(caQ.n)}종 가운데 <b>{int(inRange)}종({pct(inRange, caQ.n)}%)</b>이 이
            범위 안에 있었어요. 가운데 값은 {f1(caQ.med)}:1이에요.
          </P>
        </>
      )}

      <H>단백질이 가장 높은 사료</H>
      <ProductLinks items={top} note={(p) => `수분 제외 단백질 ${f1(dm(p, "protein")!)}% · 지방 ${dm(p, "fat") !== undefined ? f1(dm(p, "fat")!) + "%" : "-"}`} />
      <P>
        단백질이 높다고 모든 아이에게 좋은 건 아니에요. 나이, 활동량, 체중, 건강 상태에 따라 맞는 사료가 달라요. 신장 질환처럼 단백질을 조절해야 하는 경우도 있으니, 병이 있는
        아이는 수의사와 먼저 상담하세요. 전체 순위는{" "}
        <Link href="/ranking/" className="font-bold text-brand">
          성분 랭킹
        </Link>
        에서 볼 수 있어요.
      </P>
    </>
  );
}

/* ───────── 3. 그레인프리와 탄수화물 ───────── */

const STARCH = /감자|고구마|완두|렌틸|병아리콩|타피오카|카사바|잠두/;

function GrainFreeCompare({ sp }: { sp: Species }) {
  const ps = dryFoods(sp).filter((p) => (p.ing?.ingredients.length ?? 0) > 0);
  const withCarbs = ps.filter((p) => dm(p, "carbs") !== undefined);
  const gf = withCarbs.filter((p) => p.grainFree);
  const ng = withCarbs.filter((p) => !p.grainFree);
  const cg = quart(gf.map((p) => dm(p, "carbs")));
  const cn = quart(ng.map((p) => dm(p, "carbs")));
  const pg = quart(gf.map((p) => dm(p, "protein")));
  const pn = quart(ng.map((p) => dm(p, "protein")));
  const name = NAME[sp];
  if (!cg || !cn || cg.n < MIN_N || cn.n < MIN_N)
    return (
      <P>
        {name} 건사료는 아직 비교할 수 있는 수가 적어서 결론을 내리지 않았어요. (그레인프리 {int(cg?.n ?? 0)}종, 곡물 포함 {int(cn?.n ?? 0)}종)
      </P>
    );
  const diff = cg.med - cn.med;
  const verdict =
    Math.abs(diff) < 3 ? (
      <>
        두 쪽의 차이가 <b>{f1(Math.abs(diff))}%p</b>로 거의 없었어요.
      </>
    ) : diff < 0 ? (
      <>
        그레인프리 쪽이 <b>{f1(-diff)}%p 낮았어요.</b>
      </>
    ) : (
      <>
        오히려 그레인프리 쪽이 <b>{f1(diff)}%p 높았어요.</b>
      </>
    );
  const starch = gf.filter((p) => p.ing!.ingredients.some((x) => STARCH.test(x))).length;
  return (
    <>
      <Table
        head={[`${name} 건사료`, "사료 수", "탄수화물 가운데 값", "단백질 가운데 값"]}
        rows={[
          ["그레인프리", int(cg.n), `${f1(cg.med)}%`, pg ? `${f1(pg.med)}%` : "-"],
          ["곡물 포함", int(cn.n), `${f1(cn.med)}%`, pn ? `${f1(pn.med)}%` : "-"],
        ]}
      />
      <P>
        수분 제외 탄수화물(추정)의 가운데 값을 비교하면 {verdict} 그레인프리 {int(gf.length)}종 가운데 <b>{int(starch)}종</b>에는 감자·고구마·완두·렌틸콩·타피오카 같은 원료가
        들어 있었어요.
      </P>
    </>
  );
}

function GrainFreeGuide() {
  return (
    <>
      <P>
        &lsquo;그레인프리&rsquo;는 곡물을 넣지 않았다는 뜻이에요. 그런데 곡물이 없다고 탄수화물도 적을까요? 사료 알갱이를 만들려면 전분이 필요해서, 곡물 대신 감자·고구마·완두콩
        같은 원료를 넣는 경우가 많아요. 멍냥밥 데이터로 실제로 확인해 봤어요.
      </P>
      <p className="text-xs text-muted">
        {asOf()} 기준. 원료 목록에 쌀·밀·옥수수·보리·귀리 같은 곡물이 없으면 그레인프리로 분류했어요(멍냥밥의 추정). 같은 제품의 다른 용량은 하나로 셌어요.
      </p>
      <H>강아지 건사료</H>
      <GrainFreeCompare sp="dog" />
      <H>고양이 건사료</H>
      <GrainFreeCompare sp="cat" />
      <H>그래서 어떻게 고르면 될까요</H>
      <UL>
        <li>그레인프리라는 이름만 보고 저탄수화물이라고 생각하지 마세요. 탄수화물이 궁금하면 성분표로 직접 계산한 값을 보세요.</li>
        <li>곡물 알레르기가 확인된 아이라면 그레인프리가 도움이 될 수 있어요. 다만 음식 알레르기는 소고기·닭고기·유제품 같은 단백질 원료가 원인으로 더 자주 보고돼요(밀도 강아지에서 자주 보고되는 원인 중 하나예요).</li>
        <li>곡물이 들어 있다고 나쁜 사료는 아니에요. 잘 익힌 곡물은 개와 고양이도 소화할 수 있어요.</li>
      </UL>
      <Box>
        멍냥밥 목록에서 &lsquo;탄수화물 낮은순&rsquo;으로 정렬하면 그레인프리 여부와 상관없이 실제로 탄수화물이 낮은 사료를 찾을 수 있어요. 계산법은{" "}
        <Link href="/guide/carbs/" className="font-bold text-brand">
          사료 탄수화물 추정하는 법
        </Link>
        에 정리했어요.
      </Box>
    </>
  );
}

/* ───────── 4. 가격과 단백질 ───────── */

function PriceProtein({ sp }: { sp: Species }) {
  const ps = dryFoods(sp).filter((p) => p.price?.unit && !p.price.sizeConflict);
  const name = NAME[sp];
  if (ps.length < MIN_N * 4) return <P>{name} 건사료는 가격과 성분이 함께 있는 사료가 아직 적어서 비교하지 않았어요. ({int(ps.length)}종)</P>;
  const sorted = [...ps].sort((a, b) => a.price!.unit!.per100g - b.price!.unit!.per100g);
  const k = Math.floor(sorted.length / 4);
  const cheap = sorted.slice(0, k);
  const pricey = sorted.slice(-k);
  const pc = quart(cheap.map((p) => dm(p, "protein")))!;
  const pp = quart(pricey.map((p) => dm(p, "protein")))!;
  const all = quart(ps.map((p) => dm(p, "protein")))!;
  const price = quart(ps.map((p) => p.price!.unit!.per100g))!;
  const half = sorted.slice(0, Math.floor(sorted.length / 2));
  const value = half.filter((p) => dm(p, "protein")! >= all.p75).sort((a, b) => a.price!.unit!.per100g - b.price!.unit!.per100g);
  const diff = pp.med - pc.med;
  return (
    <>
      <Table
        head={[`${name} 건사료 (100g당 가격 순)`, "사료 수", "100g당 가격", "단백질 가운데 값"]}
        rows={[
          ["가장 싼 25%", int(cheap.length), `${int(cheap[0].price!.unit!.per100g)}~${int(cheap.at(-1)!.price!.unit!.per100g)}원`, `${f1(pc.med)}%`],
          ["가장 비싼 25%", int(pricey.length), `${int(pricey[0].price!.unit!.per100g)}~${int(pricey.at(-1)!.price!.unit!.per100g)}원`, `${f1(pp.med)}%`],
          ["전체", int(ps.length), `가운데 ${int(price.med)}원`, `${f1(all.med)}%`],
        ]}
      />
      <P>
        {Math.abs(diff) < 2 ? (
          <>가장 싼 쪽과 가장 비싼 쪽의 단백질 차이가 {f1(Math.abs(diff))}%p로 크지 않았어요.</>
        ) : diff > 0 ? (
          <>
            비싼 사료 쪽의 단백질이 가운데 값 기준 <b>{f1(diff)}%p 높았어요.</b> 대체로 비쌀수록 단백질이 높은 경향은 있어요.
          </>
        ) : (
          <>
            오히려 싼 사료 쪽의 단백질이 가운데 값 기준 <b>{f1(-diff)}%p 높았어요.</b>
          </>
        )}{" "}
        하지만 같은 가격대 안에서도 차이가 커요. 100g당 가격이 가운데보다 싼 사료 가운데 단백질이 상위 25%({f1(all.p75)}% 이상)에 드는 사료가 <b>{int(value.length)}종</b>{" "}
        있었어요.
      </P>
      {value.length > 0 && (
        <ProductLinks
          items={value.slice(0, 3)}
          note={(p) => `100g당 ${int(p.price!.unit!.per100g)}원 · 수분 제외 단백질 ${f1(dm(p, "protein")!)}% (${koDate(p.price!.asOf)} 쿠팡 기준)`}
        />
      )}
    </>
  );
}

function PriceProteinGuide() {
  return (
    <>
      <P>
        &lsquo;비싼 사료가 좋은 사료&rsquo;라는 말을 자주 들어요. 좋은 사료의 기준은 여러 가지지만, 그중 숫자로 확인할 수 있는 단백질만 놓고 보면 어떨까요? 멍냥밥에서 쿠팡
        가격과 성분표가 함께 있는 건사료를 100g당 가격 순으로 줄 세워 봤어요.
      </P>
      <p className="text-xs text-muted">
        {asOf()} 기준. 단백질은 수분 제외 값, 가격은 멍냥밥이 마지막으로 확인한 쿠팡 판매가를 100g당으로 바꾼 값이에요. 가격은 자주 바뀌어서 지금과 다를 수 있어요.
      </p>
      <H>강아지 건사료</H>
      <PriceProtein sp="dog" />
      <H>고양이 건사료</H>
      <PriceProtein sp="cat" />
      <H>가격을 볼 때 알아 둘 점</H>
      <UL>
        <li>단백질은 사료를 판단하는 기준 중 하나일 뿐이에요. 원료의 질, 소화율, 아이와 맞는지는 숫자만으로 알 수 없어요.</li>
        <li>같은 사료도 용량에 따라 100g당 가격이 달라요. 큰 용량이 늘 싼 것도 아니에요.</li>
        <li>사료를 바꿀 때는 7~10일에 걸쳐 천천히 섞어 바꾸세요.</li>
      </UL>
      <Box>
        목록에서 &lsquo;100g당 가격순&rsquo;으로 정렬하고 단백질 숫자를 함께 보면, 우리 아이 예산 안에서 성분이 좋은 사료를 찾기 쉬워요.{" "}
        <Link href="/guide/unit-price/" className="font-bold text-brand">
          100g당 가격으로 비교하는 법
        </Link>
        도 함께 보세요.
      </Box>
    </>
  );
}

/* ───────── 5. 사료 열량 ───────── */

function KcalGuide() {
  const d = quart(dryFoods("dog").map((p) => p.energy?.kcal));
  const c = quart(dryFoods("cat").map((p) => p.energy?.kcal));
  const all = [...dryFoods("dog"), ...dryFoods("cat")].filter((p) => p.energy);
  const label = all.filter((p) => !p.energy!.calculated).length;
  const need = 300;
  return (
    <>
      <P>
        같은 양을 먹여도 사료마다 들어가는 열량이 달라요. 열량이 높은 사료를 평소처럼 퍼 주면 살이 찌고, 낮은 사료로 바꾸면 양을 늘려야 해요. 사료 포장의 열량 표기를 읽는
        법과, 실제로 사료마다 열량이 얼마나 다른지 알아봐요.
      </P>
      <H>kcal/kg은 1kg에 든 열량이에요</H>
      <P>
        사료 포장에는 보통 <b>대사에너지(ME)</b>가 kcal/kg으로 적혀 있어요. 몸이 실제로 쓸 수 있는 열량이라는 뜻이에요. 3,500kcal/kg이라면 100g에 350kcal가 들어 있어요. 제품에
        따라 한 컵(cup)당 열량을 함께 적기도 하는데, 컵 크기는 제품마다 다를 수 있어서 저울로 무게를 재는 게 더 정확해요.
      </P>
      <H>열량이 안 적혀 있으면 계산해요</H>
      <P>
        열량 표기가 없을 때는 성분표로 대략 계산할 수 있어요. 미국 사료 규정에서 쓰는 <b>수정 애트워터 계수</b>는 단백질과 탄수화물 1g을 3.5kcal, 지방 1g을 8.5kcal로 쳐요.
      </P>
      <Box>
        열량(kcal/kg) = 10 × (3.5 × 단백질 + 8.5 × 지방 + 3.5 × 탄수화물)
        <br />
        <span className="text-muted">(모두 포장 표기 %, 탄수화물 = 100 − 단백질 − 지방 − 섬유 − 회분 − 수분)</span>
        <br />
        <br />
        예) 단백질 26, 지방 16, 섬유 4, 회분 8, 수분 10이면 탄수화물 36
        <br />
        10 × (3.5 × 26 + 8.5 × 16 + 3.5 × 36) = <b className="text-brand">3,530kcal/kg</b>
      </Box>
      <P>
        계산값은 실제 열량과 다를 수 있어요. 성분표 숫자가 최소·최대 보증치이고, 계수도 평균적인 소화율을 가정한 값이기 때문이에요. 그래서 멍냥밥은 포장이나 공식 홈페이지에
        적힌 열량을 먼저 쓰고, 없을 때만 계산값을 쓰면서 &lsquo;계산값&rsquo;이라고 표시해요.
        {all.length > 0 && (
          <>
            {" "}
            지금 성분표가 있는 건사료 {int(all.length)}종 가운데 {int(label)}종은 표기 열량, {int(all.length - label)}종은 계산값이에요.
          </>
        )}
      </P>
      <H>사료마다 열량은 이만큼 달라요</H>
      <Table
        head={["건사료 열량 (kcal/kg)", "하위 25%", "가운데 값", "상위 25%"]}
        rows={[
          ...(d && d.n >= MIN_N ? [[`강아지 (${int(d.n)}종)`, int(d.p25), <b key="m">{int(d.med)}</b>, int(d.p75)]] : []),
          ...(c && c.n >= MIN_N ? [[`고양이 (${int(c.n)}종)`, int(c.p25), <b key="m">{int(c.med)}</b>, int(c.p75)]] : []),
        ]}
      />
      <p className="text-xs text-muted">{asOf()} 기준, 멍냥밥에 성분표가 등록된 건사료(같은 제품의 다른 용량은 하나로 셈).</p>
      {d && d.n >= MIN_N && (
        <P>
          하루 {need}kcal가 필요한 강아지라면 열량 하위 25%인 사료({int(d.p25)}kcal/kg)는 하루 <b>{int((need / d.p25) * 1000)}g</b>, 상위 25%인 사료({int(d.p75)}kcal/kg)는{" "}
          <b>{int((need / d.p75) * 1000)}g</b>을 먹여야 해요. 사료를 바꾸면서 양을 그대로 두면 이만큼 차이가 나요.
        </P>
      )}
      <Box>
        우리 아이에게 하루 몇 kcal가 필요한지는{" "}
        <Link href="/guide/feeding-amount/" className="font-bold text-brand">
          하루 급여량 계산법
        </Link>
        에 정리했어요. 마이펫에 몸무게를 넣으면 상품 페이지마다 하루 급여량을 계산해 보여 줘요.
      </Box>
    </>
  );
}

/* ───────── 6. 쿠팡 사료 가격 변동 ───────── */

function PriceChangeGuide() {
  const end = lastCollected();
  const ps = getProducts().filter((p) => p.price);
  const DAYS = 30;
  const startT = end ? new Date(end + "T00:00:00Z").getTime() - (DAYS - 1) * 86_400_000 : 0;
  const swings: number[] = [];
  const counts: number[] = [];
  for (const p of ps) {
    const h = getPriceHistory(p.id).filter((x) => new Date(x.date + "T00:00:00Z").getTime() >= startT);
    if (h.length < DAYS - 5) continue;
    const pr = h.map((x) => x.price);
    let c = 0;
    for (let i = 1; i < pr.length; i++) if (pr[i] !== pr[i - 1]) c++;
    counts.push(c);
    swings.push(((Math.max(...pr) - Math.min(...pr)) / Math.min(...pr)) * 100);
  }
  const n = swings.length;
  const changed = counts.filter((c) => c > 0).length;
  const sw = quart(swings.filter((s) => s > 0));
  const bucket = (lo: number, hi: number) => swings.filter((s) => s >= lo && s < hi).length;
  const buckets: [string, number][] = [
    ["변동 없음", swings.filter((s) => s === 0).length],
    ["5% 미만", bucket(Number.MIN_VALUE, 5)],
    ["5~10%", bucket(5, 10)],
    ["10~20%", bucket(10, 20)],
    ["20% 이상", bucket(20, Infinity)],
  ];
  return (
    <>
      <P>
        쿠팡에서 사료를 사다 보면 어제와 오늘 가격이 다른 경우가 많아요. 실제로 얼마나 자주, 얼마나 크게 바뀔까요? 멍냥밥은 하루에도 여러 번 쿠팡 가격을 확인해 기록하고
        있어서, 그 기록으로 정리해 봤어요.
      </P>
      {n < 50 ? (
        <P>아직 가격 기록이 충분히 쌓이지 않았어요. 기록이 더 쌓이면 이 글이 자동으로 채워져요.</P>
      ) : (
        <>
          <p className="text-xs text-muted">
            {end ? `${end.slice(0, 4)}년 ${koDate(end)}` : "최근"}까지 {DAYS}일 동안 가격 기록이 있는 상품 {int(n)}개. 사료·간식·영양제·용품을 모두 포함하고, 같은 제품의
            다른 용량은 하나로 셌어요.
          </p>
          <H>30일 동안 가격이 바뀐 상품</H>
          <P>
            {int(n)}개 가운데 <b>{int(changed)}개({pct(changed, n)}%)</b>가 30일 안에 한 번 이상 가격이 바뀌었어요.
            {sw && (
              <>
                {" "}
                가격이 바뀐 상품의 최저가와 최고가 차이는 가운데 값이 <b>{f1(sw.med)}%</b>였어요. 3만 원짜리 사료라면 약 {int(Math.round((30000 * sw.med) / 100 / 100) * 100)}원이에요.
              </>
            )}
          </P>
          <Table head={["30일 최저가 ↔ 최고가 차이", "상품 수", "비율"]} rows={buckets.map(([l, c]) => [l, int(c), `${pct(c, n)}%`])} />
          <P>
            {int(bucket(10, Infinity))}개({pct(bucket(10, Infinity), n)}%)는 한 달 사이 가격이 10% 넘게 오르내렸어요. 매달 사는 사료라면 언제 사느냐에 따라 1년에 한 달 치
            사료값 이상 차이가 날 수도 있어요.
          </P>
        </>
      )}
      <H>조금이라도 싸게 사려면</H>
      <UL>
        <li>
          상품 페이지의 <b>가격 그래프</b>에서 최근 최저·평균·최고가를 보고, 지금 가격이 어느 쪽인지 확인하세요.
        </li>
        <li>
          가격 기록이 충분한 상품은 &lsquo;최근 N일 중 최저가&rsquo; 표시가 붙어요. 다 떨어지기 며칠 전에 미리 확인해 두면 급하게 비싼 날 사는 일을 줄일 수 있어요.
        </li>
        <li>
          찜해 두고 <b>가격 알림</b>을 켜면, 가격이 내려갔을 때 알려 드려요.
        </li>
      </UL>
      <Box>
        멍냥밥이 확인하지 못한 시간에 잠깐 바뀐 가격은 기록에 없을 수 있어요. 쿠팡에서 보는 가격이 최종 가격이니 구매 전에 꼭 확인하세요. 와우 회원 할인이나 쿠폰은 기록에
        들어 있지 않아요.
      </Box>
    </>
  );
}

/* ───────── 7. 100g당 가격과 대용량 ───────── */

function UnitPriceGuide() {
  const foods = getAllActiveProducts().filter((p) => (p.category === "dog-food" || p.category === "cat-food") && p.price?.unit && !p.price.sizeConflict);
  const groups = new Map<string, Product[]>();
  for (const p of foods) {
    const k = p.representative ?? p.id;
    groups.set(k, [...(groups.get(k) ?? []), p]);
  }
  const pairs: { small: Product; big: Product; sg: number; bg: number; ratio: number }[] = [];
  for (const g of groups.values()) {
    const w = g.map((p) => ({ p, g: (p.price!.current / p.price!.unit!.per100g) * 100 })).sort((a, b) => a.g - b.g);
    if (w.length < 2) continue;
    const s = w[0];
    const b = w.at(-1)!;
    if (b.g < s.g * 2) continue;
    pairs.push({ small: s.p, big: b.p, sg: s.g, bg: b.g, ratio: b.p.price!.unit!.per100g / s.p.price!.unit!.per100g });
  }
  const cheaper = pairs.filter((x) => x.ratio < 0.98).length;
  const pricier = pairs.filter((x) => x.ratio > 1.02).length;
  const rq = quart(pairs.map((x) => x.ratio));
  const g = (v: number) => (v >= 1000 ? `${f1(v / 1000)}kg` : `${int(v)}g`);
  return (
    <>
      <P>
        사료는 용량이 제각각이라 판매가만 보면 어느 쪽이 싼지 알기 어려워요. 1.5kg에 2만 원인 사료와 6kg에 6만 원인 사료 중 어느 쪽이 쌀까요? 이럴 때는 <b>100g당 가격</b>으로
        바꿔서 비교하면 돼요.
      </P>
      <H>계산법</H>
      <Box>
        100g당 가격 = 판매가 ÷ 총 중량(g) × 100
        <br />
        <br />
        1.5kg 20,000원 → 20,000 ÷ 1,500 × 100 = <b>1,333원</b>
        <br />
        6kg 60,000원 → 60,000 ÷ 6,000 × 100 = <b className="text-brand">1,000원</b>
      </Box>
      <P>
        대형마트나 온라인몰에 적힌 &lsquo;100g당 OO원&rsquo;이 이 값이에요. 가격표시제에서 반려동물 사료의 단위가격은 100g 기준으로 표시해요. 멍냥밥도 모든 사료를 100g당
        가격으로 보여 줘서, 용량이 달라도 바로 비교할 수 있어요.
      </P>
      <H>큰 용량이 정말 쌀까요?</H>
      {pairs.length < 5 ? (
        <P>같은 제품을 여러 용량으로 비교할 수 있는 경우가 아직 적어서 정리하지 않았어요.</P>
      ) : (
        <>
          <P>
            멍냥밥에서 같은 사료를 작은 용량과 큰 용량(2배 이상)으로 함께 파는 경우 {int(pairs.length)}쌍을 비교했어요. 그중 <b>{int(cheaper)}쌍</b>은 큰 용량이 100g당 더
            쌌고, <b>{int(pricier)}쌍</b>은 오히려 큰 용량이 더 비쌌어요.
            {rq && rq.med < 1 && <> 가운데 값으로 보면 큰 용량이 100g당 약 {int((1 - rq.med) * 100)}% 쌌어요.</>}
          </P>
          <Table
            head={["사료", "작은 용량", "큰 용량"]}
            rows={[...pairs]
              .sort((a, b) => a.ratio - b.ratio)
              .slice(0, 5)
              .map((x) => [
                <Link key="l" href={`/p/${x.big.id}/`} className="hover:text-brand">
                  {x.big.name.length > 28 ? x.big.name.slice(0, 28) + "…" : x.big.name}
                </Link>,
                `${g(x.sg)} · 100g당 ${int(x.small.price!.unit!.per100g)}원`,
                `${g(x.bg)} · 100g당 ${int(x.big.price!.unit!.per100g)}원`,
              ])}
          />
          <p className="text-xs text-muted">{asOf()} 기준 쿠팡 판매가. 판매처가 다른 상품끼리 비교한 경우도 있고, 가격은 자주 바뀌어요.</p>
        </>
      )}
      <H>큰 용량을 살 때 생각할 것</H>
      <UL>
        <li>개봉한 건사료는 공기와 닿으면서 기름이 산패해요. 4~6주 안에 다 먹일 수 있는 크기가 좋아요.</li>
        <li>처음 먹이는 사료는 작은 용량으로 먼저 사서 잘 먹는지, 변 상태는 괜찮은지 확인하세요.</li>
        <li>큰 용량이 늘 싼 건 아니니, 살 때마다 100g당 가격을 확인하세요.</li>
      </UL>
      <Box>
        한 봉지를 며칠 동안 먹일지는 하루 급여량으로 계산할 수 있어요.{" "}
        <Link href="/guide/storing-food/" className="font-bold text-brand">
          사료 보관법
        </Link>
        도 함께 보세요.
      </Box>
    </>
  );
}

/* ───────── 8. 원료 이름 읽기 ───────── */

function IngredientNamesGuide() {
  const ps = [...dryFoods("dog"), ...dryFoods("cat")].filter((p) => p.ingredientsOrdered && p.ing!.ingredients.length);
  const first = new Map<string, number>();
  for (const p of ps) {
    const f = p.ing!.ingredients[0].replace(/\(.*$/, "").replace(/\s*\d+(\.\d+)?\s*%.*$/, "").trim();
    if (!f || /^단백질|^\d/.test(f)) continue;
    first.set(f, (first.get(f) ?? 0) + 1);
  }
  const top = [...first].sort((a, b) => b[1] - a[1]).slice(0, 10);
  const counted = [...first.values()].reduce((a, b) => a + b, 0);
  return (
    <>
      <P>
        사료 원료 목록에는 &lsquo;닭고기&rsquo;, &lsquo;닭고기분&rsquo;, &lsquo;육분&rsquo;, &lsquo;가금류 부산물&rsquo;처럼 비슷하지만 다른 이름이 섞여 있어요. 이름마다 무엇을
        뜻하는지 알면 원료 목록이 훨씬 잘 읽혀요.
      </P>
      <H>&lsquo;닭고기&rsquo;와 &lsquo;닭고기분&rsquo;은 달라요</H>
      <UL>
        <li>
          <b>닭고기·생연어·신선한 OO</b>: 손질한 날고기예요. 날고기는 무게의 상당 부분이 수분이라, 사료를 만들며 수분이 빠지면 실제로 남는 양은 생각보다 적어요.
        </li>
        <li>
          <b>닭고기분·연어분·OO밀(meal)</b>: 고기를 익히고 수분과 기름을 빼서 말린 가루예요. 이미 수분이 빠진 상태라 같은 무게라면 단백질이 훨씬 많아요.
        </li>
      </UL>
      <P>
        원료는 보통 넣은 무게가 많은 순서로 적어요. 그래서 날고기가 맨 앞에 있어도 수분이 빠진 뒤에는 뒤에 적힌 곡물이나 분말 원료보다 적을 수 있어요. 반대로 &lsquo;닭고기분&rsquo;이
        앞에 있으면 단백질의 주요 공급원이라고 볼 수 있어요.
      </P>
      <H>동물 이름이 없는 원료</H>
      <UL>
        <li>
          <b>육분·동물성 단백질·가금류</b>처럼 어떤 동물인지 적혀 있지 않은 원료는 여러 동물이 섞였을 수 있어요. 특정 단백질에 알레르기가 있는 아이라면 원료가 분명하게 적힌
          사료가 피하기 쉬워요.
        </li>
        <li>
          <b>부산물</b>은 살코기 외의 부위(내장 등)를 뜻해요. 내장도 영양이 있는 부위라 부산물이라는 이유만으로 나쁜 원료는 아니지만, 어떤 부위인지 알기 어려워요.
        </li>
      </UL>
      <H>같은 재료를 나눠 적는 경우</H>
      <P>
        완두, 완두 단백, 완두 섬유처럼 한 재료를 여러 이름으로 나눠 적으면 각각은 뒤로 밀리지만 합치면 맨 앞 원료보다 많을 수도 있어요. 원료 목록을 볼 때는 비슷한 이름을 묶어서
        보세요.
      </P>
      {top.length >= 5 && (
        <>
          <H>멍냥밥 사료의 첫 번째 원료</H>
          <P>
            원료 순서가 확인된 건사료 {int(counted)}종에서 맨 앞에 적힌 원료를 세어 봤어요. 표기는 사료마다 조금씩 달라서 적힌 그대로 셌어요.
          </P>
          <Table head={["첫 번째 원료", "사료 수"]} rows={top.map(([name, c]) => [name, int(c)])} />
          <p className="text-xs text-muted">{asOf()} 기준, 성분표를 순서대로 옮겨 적은 강아지·고양이 건사료.</p>
        </>
      )}
      <Box>
        멍냥밥 상품 페이지에서는 원료 목록과 알레르기 주의 원료를 함께 보여 줘요. 알레르기가 있는 아이라면{" "}
        <Link href="/guide/allergy-food/" className="font-bold text-brand">
          알레르기가 있는 아이의 사료 고르기
        </Link>
        도 함께 보세요.
      </Box>
    </>
  );
}

export const DATA_GUIDES: Guide[] = [
  {
    slug: "dog-dry-food-numbers",
    title: "강아지 건사료, 보통은 단백질 몇 %일까",
    summary: "멍냥밥에 모인 강아지 건사료 성분표를 줄 세워 단백질·지방·탄수화물·열량의 보통 범위를 정리했어요. 내 사료가 어디쯤인지 비교해 보세요.",
    updated: UPDATED,
    body: <FoodProfile sp="dog" />,
  },
  {
    slug: "cat-dry-food-numbers",
    title: "고양이 건사료, 보통은 단백질 몇 %일까",
    summary: "멍냥밥에 모인 고양이 건사료 성분표로 단백질·지방·탄수화물·열량의 보통 범위와 AAFCO 최소 기준을 비교했어요.",
    updated: UPDATED,
    body: <FoodProfile sp="cat" />,
  },
  {
    slug: "grain-free-carbs-data",
    title: "그레인프리면 탄수화물이 적을까? 데이터로 확인했어요",
    summary: "곡물이 없는 사료와 곡물이 든 사료의 탄수화물을 실제 성분표로 비교했어요. 곡물 대신 무엇이 들어가는지도 알아봐요.",
    updated: UPDATED,
    body: <GrainFreeGuide />,
  },
  {
    slug: "price-vs-protein",
    title: "비싼 사료는 단백질이 더 많을까",
    summary: "100g당 가격 순으로 건사료를 줄 세워 가격과 단백질의 관계를 확인했어요. 싸면서 단백질이 높은 사료도 찾아봐요.",
    updated: UPDATED,
    body: <PriceProteinGuide />,
  },
  {
    slug: "food-calories",
    title: "사료 칼로리 표기 읽는 법",
    summary: "kcal/kg의 뜻, 열량이 안 적힌 사료의 계산법, 사료마다 열량이 얼마나 다르고 급여량이 얼마나 달라지는지 알아봐요.",
    updated: UPDATED,
    body: <KcalGuide />,
  },
  {
    slug: "coupang-price-changes",
    title: "쿠팡 사료 가격은 얼마나 자주 바뀔까",
    summary: "멍냥밥이 매일 기록한 쿠팡 가격으로 한 달 동안 가격이 얼마나 자주, 얼마나 크게 바뀌는지 정리했어요.",
    updated: UPDATED,
    body: <PriceChangeGuide />,
  },
  {
    slug: "unit-price",
    title: "100g당 가격으로 비교하는 법: 큰 용량이 늘 쌀까",
    summary: "용량이 다른 사료를 100g당 가격으로 비교하는 법과, 같은 사료의 작은 용량·큰 용량 가격을 실제로 비교한 결과예요.",
    updated: UPDATED,
    body: <UnitPriceGuide />,
  },
  {
    slug: "ingredient-names",
    title: "닭고기와 닭고기분은 뭐가 다를까: 원료 이름 읽기",
    summary: "날고기와 분말 원료의 차이, 동물 이름이 없는 원료, 부산물, 같은 재료를 나눠 적는 경우까지 원료 목록 읽는 법을 정리했어요.",
    updated: UPDATED,
    body: <IngredientNamesGuide />,
  },
];
