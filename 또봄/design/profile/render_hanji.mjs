// 사진을 올리지 않은 회원의 기본 프로필 바탕(한지 이름꽃)을 만든다. 별명 첫 글자는 demo/components/ui.tsx의 House가 가운데에 쓴다.
// 봄이는 AI이므로 회원 그림에는 봄이의 얼굴을 넣지 않는다.
// 실행: node design/profile/render_hanji.mjs (또봄 폴더에서. demo의 패키지와 Chrome을 쓴다)
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const demo = path.join(import.meta.dirname, "..", "..", "demo");
const need = createRequire(path.join(demo, "package.json"));
const sharp = need("sharp");
const { chromium } = need("playwright-core");
const out = path.join(demo, "public", "profile");

// [바탕, 앞 꽃잎, 뒤 꽃잎]. 0~5는 회원 번호를 6으로 나눈 나머지, admin은 운영자가 쓴다.
const COLORS = {
  0: ["#fff0bd", "#ffcb2e", "#f2a900"],
  1: ["#fbdcd2", "#f28b78", "#d9614e"],
  2: ["#d3ebf0", "#79bccb", "#4a93a5"],
  3: ["#e8def3", "#b79bd6", "#8d6cb5"],
  4: ["#dcedd2", "#86c08c", "#559a62"],
  5: ["#fbdbe6", "#ee8fb0", "#cf6189"],
  admin: ["#e9e2d5", "#8b8070", "#60584c"],
};

const PETAL = "M0-70C-40-92-72-140-64-180C-56-218-24-236 0-236C24-236 56-218 64-180C72-140 40-92 0-70Z";
const torn = (d, fill, at = "") => `<g filter="url(#torn)" ${at}><path d="${d}" fill="${fill}"/></g>`;
const ring = (turn, scale, fill) => Array.from({ length: 8 }, (_, i) => torn(PETAL, fill, `transform="translate(256 256) rotate(${i * 45 + turn}) scale(${scale})"`)).join("");

function draw([bg, front, back]) {
  let seed = 7; // 다시 만들어도 섬유가 같은 자리에 오게 한다
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const fibers = (n, color, opacity) => Array.from({ length: n }, () => {
    const [x, y, a, l, q] = [rand() * 512, rand() * 512, rand() * 6.28, 18 + rand() * 46, (rand() - .5) * 30];
    return `<path d="M${x} ${y}q${Math.cos(a) * l / 2 + q} ${Math.sin(a) * l / 2 - q} ${Math.cos(a) * l} ${Math.sin(a) * l}" stroke="${color}" stroke-width="${.8 + rand() * 1.3}" opacity="${opacity * (.5 + rand() * .5)}"/>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512"><defs>
<filter id="torn" x="-.25" y="-.25" width="1.5" height="1.5"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="4" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="11" result="c"/><feMorphology in="SourceAlpha" operator="dilate" radius="4" result="m"/><feDisplacementMap in="m" in2="n" scale="20" xChannelSelector="G" yChannelSelector="R" result="e"/><feFlood flood-color="#fffaf0"/><feComposite in2="e" operator="in" result="w"/><feMerge result="all"><feMergeNode in="w"/><feMergeNode in="c"/></feMerge><feDropShadow in="all" dx="1" dy="3" stdDeviation="3" flood-color="#5a3a1a" flood-opacity=".3"/></filter>
<filter id="grain" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".012 .11" numOctaves="4" seed="9"/><feColorMatrix values="0 0 0 0 .45  0 0 0 0 .32  0 0 0 0 .16  .9 0 0 0 -.36"/></filter>
<filter id="cloud" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".02" numOctaves="3" seed="3"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 1.6 0 0 -.62"/></filter></defs>
<path d="M0 0h512v512H0z" fill="${bg}"/><path d="M0 0h512v512H0z" filter="url(#cloud)"/>
<g fill="none" stroke-linecap="round">${fibers(50, "#fff", .7)}${fibers(20, "#8a6236", .35)}</g>
${ring(22.5, .96, back)}${ring(0, 1, front)}
<g fill="none" stroke-linecap="round">${fibers(40, "#fff", .5)}</g>
${torn("M114 256a142 142 0 1 0 284 0a142 142 0 1 0-284 0Z", "#fff8e8")}
<path d="M0 0h512v512H0z" filter="url(#grain)" opacity=".35"/></svg>`;
}

fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ viewport: { width: 512, height: 512 } });
  for (const [name, colors] of Object.entries(COLORS)) {
    await page.setContent(`<style>body{margin:0}svg{display:block}</style>${draw(colors)}`);
    await sharp(await page.screenshot()).webp({ quality: 85 }).toFile(path.join(out, `hanji-${name}.webp`));
  }
} finally { await browser.close(); }
