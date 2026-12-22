import type { MetadataRoute } from "next";
import { CATEGORIES, getCategoryProducts, hasNutrients, getProducts, type CategoryKey } from "@/lib/data";
import { SITE_URL } from "@/lib/format";
import { GUIDES } from "@/lib/guides";
import { COLLECTIONS, MIN_INDEXABLE, collectionItems } from "@/lib/collections";
import { getBrands } from "@/lib/brands";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const urls: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/` },
    { url: `${SITE_URL}/ranking/` },
    { url: `${SITE_URL}/guide/` },
    ...GUIDES.map((g) => ({ url: `${SITE_URL}/guide/${g.slug}/`, lastModified: g.updated })),
    { url: `${SITE_URL}/about/` },
    { url: `${SITE_URL}/contact/` },
    { url: `${SITE_URL}/terms/` },
    { url: `${SITE_URL}/privacy/` },
    { url: `${SITE_URL}/vs/` },
    { url: `${SITE_URL}/tools/feeding/` },
    { url: `${SITE_URL}/best/` },
    // 상품이 충분한 순위·브랜드만 (빈약한 페이지는 검색에 내보내지 않는다)
    ...COLLECTIONS.filter((c) => collectionItems(c).length >= MIN_INDEXABLE).map((c) => ({ url: `${SITE_URL}/best/${c.slug}/` })),
    { url: `${SITE_URL}/brand/` },
    ...getBrands()
      .filter((b) => b.products.length >= 2)
      .map((b) => ({ url: `${SITE_URL}/brand/${b.slug}/` })),
    // 비교 페이지(/vs/쌍)는 넣지 않는다: 같은 틀에 숫자만 다른 페이지가 수백 개이고, 상품이 바뀌면 사라진다 (검색 제외로 표시함, 2026-12-22)
  ];
  // 분류 목록은 1쪽만 넣는다. 2쪽부터는 검색 제외(noindex) 페이지이고,
  // 예전처럼 전체 상품 수로 쪽수를 세면 성분표 있는 상품만 보여 주는 사료 목록에는 없는 쪽(404)이 생겼다 (네이버 '접근 불가', 2026-12-22)
  for (const key of Object.keys(CATEGORIES) as CategoryKey[]) {
    if (getCategoryProducts(key).length) urls.push({ url: `${SITE_URL}/c/${key}/` });
  }
  // 상품은 성분표가 있는 대표 페이지만 (성분표 없는 페이지는 검색 제외, 다른 용량·판매처 페이지는 대표 페이지가 원본이라 뺀다. 2026-12-22)
  for (const p of getProducts()) if (!p.representative && hasNutrients(p)) urls.push({ url: `${SITE_URL}/p/${p.id}/` });
  // Next 는 주소를 <loc> 에 그대로 넣는다. &·< 등이 섞이면 XML 이 깨져 구글이 사이트맵 전체를 못 읽으므로 여기서 바꿔 둔다
  const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
  return urls.map((u) => ({ ...u, url: xml(u.url) }));
}
