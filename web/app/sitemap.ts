import type { MetadataRoute } from "next";
import { CATEGORIES, PAGE_SIZE, getCategoryProducts, getProducts, type CategoryKey } from "@/lib/data";
import { SITE_URL } from "@/lib/format";
import { GUIDES } from "@/lib/guides";
import { vsPairs, vsSlug } from "@/lib/similar";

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
    ...vsPairs().map(([a, b]) => ({ url: `${SITE_URL}/vs/${vsSlug(a, b)}/` })),
  ];
  for (const key of Object.keys(CATEGORIES) as CategoryKey[]) {
    const pages = Math.ceil(getCategoryProducts(key).length / PAGE_SIZE);
    for (let n = 1; n <= pages; n++) urls.push({ url: `${SITE_URL}/c/${key}/${n === 1 ? "" : `${n}/`}` });
  }
  for (const p of getProducts()) urls.push({ url: `${SITE_URL}/p/${p.id}/` });
  return urls;
}
