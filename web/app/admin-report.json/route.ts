import { CATEGORIES, getInactiveProducts, getProducts, type Product } from "@/lib/data";
import { canCompare } from "@/lib/compare-basis";
import { getPriceHistory, lastCollected } from "@/lib/prices";
import fs from "node:fs";
import path from "node:path";

/** 작업이 관리자 요청을 몇 번까지 반영했는지 (data/admin-applied.json: 수정, data/adds-applied.json: 상품 추가) */
function appliedLastId(file = "admin-applied.json"): number {
  try {
    return JSON.parse(fs.readFileSync(path.join(process.cwd(), "..", "data", file), "utf-8")).lastId ?? 0;
  } catch {
    return 0;
  }
}

export const dynamic = "force-static";

// 관리자 페이지용 보고서 (빌드할 때 만든다). 개인 정보는 없다 (상품·수집 상태뿐).
// - issues: 오늘 확인이 필요한 특이사항
// - products: 상품 관리 화면 목록 (숨긴 상품 포함)

const PRICE_JUMP = 0.2; // 하루 사이 20% 넘게 바뀌면 알린다

function slim(p: Product) {
  return {
    id: p.id,
    name: p.name,
    brand: p.brand,
    category: p.category,
    categoryName: CATEGORIES[p.category].name,
    image: p.image,
    link: p.link,
    price: p.price?.current ?? null,
    priceAsOf: p.price?.asOf ?? null,
    priceHeld: p.priceHeld,
    sizeConflict: p.price?.sizeConflict ?? null,
    unit: p.price?.unit ? `${p.price.unit.label} ${p.price.unit.value.toLocaleString("ko-KR")}원` : null,
    hasIngredients: !!p.ing,
    comparable: canCompare(p),
    held: p.held,
    heldByCheck: p.held?.startsWith("같은 제품인지 확인 필요") ?? false,
    inactive: p.inactive,
    vendorItemId: p.coupangIds?.vendorItemId ?? null,
    // 관리자 확인용 일반 쿠팡 주소 (파트너스 링크가 아니라 본인 클릭이 실적으로 잡히지 않는다)
    coupangUrl: p.coupangIds?.vendorItemId
      ? `https://www.coupang.com/vp/products/${p.coupangIds.productId}?${new URLSearchParams({ ...(p.coupangIds.itemId ? { itemId: p.coupangIds.itemId } : {}), vendorItemId: p.coupangIds.vendorItemId })}`
      : null,
    // 관리자 메모는 공개 파일에 넣지 않는다 (관리자 화면이 로그인한 상태로 /api/admin/edits 에서 읽는다)
    linkedBy: p.admin.linkedBy,
    linkedAt: p.admin.linkedAt,
    gramsSource: p.admin.gramsSource,
  };
}

export function GET() {
  const active = getProducts();
  const hidden = getInactiveProducts();
  const last = lastCollected();
  const today = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10); // 한국 날짜 (빌드 시각)

  const jumps = active
    .map((p) => {
      const h = getPriceHistory(p.id);
      if (h.length < 2) return null;
      const prev = h[h.length - 2].price;
      const cur = h[h.length - 1].price;
      const r = (cur - prev) / prev;
      return Math.abs(r) >= PRICE_JUMP ? { id: p.id, name: p.name, prev, cur, pct: Math.round(r * 100) } : null;
    })
    .filter(Boolean);

  const issues = {
    builtAt: today,
    lastCollected: last,
    collectionLate: !last || last < today,
    hidden: hidden.map((p) => ({ id: p.id, name: p.name, since: p.inactive!.since, reason: p.inactive!.reason ?? "" })),
    held: [...active, ...hidden].filter((p) => p.held).map((p) => ({ id: p.id, name: p.name, reason: p.held })),
    relinkedToday: active.filter((p) => p.admin.linkedAt === today && p.admin.linkedBy === "relink").map((p) => ({ id: p.id, name: p.name })),
    priceJumps: jumps,
    noPrice: active.filter((p) => !p.price && !p.priceHeld).map((p) => ({ id: p.id, name: p.name })),
    priceHeld: active.filter((p) => p.priceHeld).map((p) => ({ id: p.id, name: p.name, price: p.priceHeld!.price, reason: p.priceHeld!.reason })),
    noSize: active.filter((p) => p.price && !p.price.unit).length,
    noIngredients: active.filter((p) => !p.ing).length,
    notComparable: active.filter((p) => p.ing && !canCompare(p)).length,
    total: active.length,
    appliedLastId: appliedLastId(),
    addsAppliedLastId: appliedLastId("adds-applied.json"),
  };
  return Response.json({ issues, products: [...active, ...hidden].map(slim) });
}
