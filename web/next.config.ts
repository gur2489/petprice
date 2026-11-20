import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 정적 사이트로 내보낸다 (out/ 폴더). 서버 없이 Cloudflare Pages 등에 올린다.
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
