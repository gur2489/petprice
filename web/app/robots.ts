import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/format";

export const dynamic = "force-static";

/**
 * AI 봇 차단 목록: 학습용 수집, AI 검색 색인, 사용자 대신 읽어 가는 AI 비서를 모두 막는다.
 * 일반 검색엔진(Googlebot, Yeti(네이버), Bingbot, Daum)은 막지 않는다. 막으면 검색에서 사라진다.
 * robots.txt 는 "요청"이라 지키지 않는 봇도 있다. 실제 차단은 Cloudflare AI Crawl Control 에서 한다.
 */
const AI_BOTS = [
  // OpenAI
  "GPTBot", "ChatGPT-User", "OAI-SearchBot",
  // Anthropic
  "ClaudeBot", "Claude-User", "Claude-SearchBot", "Claude-Web", "anthropic-ai",
  // Google (검색은 그대로, Gemini 학습·Vertex AI 만)
  "Google-Extended", "Google-CloudVertexBot", "GoogleOther",
  // Apple, Meta, Amazon
  "Applebot-Extended", "meta-externalagent", "meta-externalfetcher", "FacebookBot", "Amazonbot",
  // Perplexity, Mistral, Cohere, DeepSeek 등
  "PerplexityBot", "Perplexity-User", "MistralAI-User", "MistralAI-Training", "cohere-ai", "cohere-training-data-crawler",
  "DeepSeekBot", "YouBot", "DuckAssistBot", "PanguBot", "KimiBot",
  // 대규모 수집기
  "CCBot", "Bytespider", "Diffbot", "Timpibot", "ImagesiftBot", "omgili", "Omgilibot", "Webzio-Extended", "AI2Bot",
  "Ai2Bot-Dolma", "Kangaroo Bot", "img2dataset", "Scrapy", "FirecrawlAgent",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: AI_BOTS, disallow: "/" },
      { userAgent: "*", allow: "/", disallow: ["/search/", "/admin/"] },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
