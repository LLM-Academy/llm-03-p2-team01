import next from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";

const config = [...next, ...ts, { rules: { "@next/next/no-location-assign-relative-destination": "off" } }, // 회원을 바꾸면 이전 회원의 화면 상태를 남기지 않도록 새로 불러온다.
  { ignores: [".next/", "data/", "public/ocr/", "public/asr/", "next-env.d.ts"] }];
export default config;
