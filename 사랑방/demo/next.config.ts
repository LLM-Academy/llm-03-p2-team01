import type { NextConfig } from "next";

const config: NextConfig = { turbopack: { root: __dirname }, devIndicators: false,
  // 발표자료: public/presentation/index.html
  redirects: async () => [{ source: "/presentation", destination: "/presentation/index.html", permanent: false }],
};
export default config;
