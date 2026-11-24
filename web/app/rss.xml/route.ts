import { CATEGORIES, getProducts } from "@/lib/data";
import { SITE_NAME, SITE_URL } from "@/lib/format";
import { GUIDES } from "@/lib/guides";
import { COLLECTIONS, MIN_INDEXABLE, collectionItems } from "@/lib/collections";

export const dynamic = "force-static";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** "2026-11-23" → RSS 날짜 (한국 시간 오전 9시) */
const rssDate = (d: string) => new Date(`${d}T09:00:00+09:00`).toUTCString();

type Item = { title: string; link: string; description: string; category: string; date?: string };

/** 검색엔진(네이버 서치어드바이저 등)에 새 글을 알리는 RSS: 가이드 + 상품 성분 페이지 */
export function GET() {
  const items: Item[] = [
    ...[...GUIDES]
      .sort((a, b) => b.updated.localeCompare(a.updated))
      .map((g) => ({ title: g.title, link: `${SITE_URL}/guide/${g.slug}/`, description: g.summary, category: "가이드", date: g.updated })),
    { title: "강아지·고양이 사료 급여량 계산기", link: `${SITE_URL}/tools/feeding/`, description: "몸무게·나이·체형과 사료 칼로리로 하루 급여량(g)을 계산해요.", category: "도구" },
    ...COLLECTIONS.filter((c) => collectionItems(c).length >= MIN_INDEXABLE).map((c) => ({
      title: c.title,
      link: `${SITE_URL}/best/${c.slug}/`,
      description: c.intro,
      category: "조건별 순위",
    })),
    ...getProducts().map((p) => {
      const dm = p.ing?.dryMatter ?? {};
      const parts = [
        dm.protein != null && `단백질 ${dm.protein}%`,
        dm.fat != null && `지방 ${dm.fat}%`,
        dm.carbs != null && `탄수화물 ${dm.carbs}%`,
      ].filter(Boolean);
      const desc = [
        `${p.brand ? `${p.brand} · ` : ""}${CATEGORIES[p.category].name}`,
        parts.length ? `수분 제외 기준 ${parts.join(", ")}` : "성분 정보",
        p.kcal ? `${p.kcal.toLocaleString("ko-KR")}kcal/kg` : "",
      ]
        .filter(Boolean)
        .join(" · ");
      return { title: `${p.name} 성분`, link: `${SITE_URL}/p/${p.id}/`, description: desc, category: CATEGORIES[p.category].name };
    }),
  ];
  const latest = GUIDES.map((g) => g.updated).sort().at(-1) ?? "2026-11-24";

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${esc(SITE_NAME)} - 강아지·고양이 사료 성분 비교</title>
<link>${SITE_URL}/</link>
<description>강아지·고양이 사료와 영양제의 성분을 수분 제외 기준으로 비교하고, 사료 고르는 법을 알려 드려요.</description>
<language>ko</language>
<lastBuildDate>${rssDate(latest)}</lastBuildDate>
<atom:link href="${SITE_URL}/rss.xml" rel="self" type="application/rss+xml" />
${items
  .map(
    (i) => `<item>
<title>${esc(i.title)}</title>
<link>${i.link}</link>
<guid isPermaLink="true">${i.link}</guid>
<description>${esc(i.description)}</description>
<category>${esc(i.category)}</category>${i.date ? `\n<pubDate>${rssDate(i.date)}</pubDate>` : ""}
</item>`,
  )
  .join("\n")}
</channel>
</rss>
`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
