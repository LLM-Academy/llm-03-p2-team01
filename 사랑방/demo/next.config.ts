import type { NextConfig } from "next";

const config: NextConfig = { turbopack: { root: __dirname }, devIndicators: false,
  // 발표자료: 원본은 ../presentation, scripts/presentation.mjs가 public에 복사한다
  redirects: async () => [{ source: "/presentation", destination: "/presentation/index.html", permanent: false }],
};
export default config;
