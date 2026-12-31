import type { NextConfig } from "next";

const config: NextConfig = { turbopack: { root: __dirname }, devIndicators: false,
  // 배포할 때 미리 받은 복지 소식(scripts/welfare.mjs)을 서버에 함께 넣는다
  outputFileTracingIncludes: { "/api/**": ["./welfare-seed/*.json"] },
  // 발표자료: 원본은 ../presentation, scripts/presentation.mjs가 public에 복사한다
  redirects: async () => [{ source: "/presentation", destination: "/presentation/index.html", permanent: false }],
};
export default config;
