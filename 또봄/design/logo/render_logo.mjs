// 글자 로고와 character/bomi.png로 로고와 데모의 아이콘, 봄이 그림, 발표자료 표지의 로고를 만든다. 그림이나 글자를 바꾸면 다시 실행한다.
// 실행: node design/logo/render_logo.mjs (또봄 폴더에서. demo의 패키지와 Chrome을 쓴다)
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const root = path.join(import.meta.dirname, "..", "..");
const demo = path.join(root, "demo");
const need = createRequire(path.join(demo, "package.json"));
const sharp = need("sharp");
const { chromium } = need("playwright-core");
const bomi = path.join(root, "character", "bomi.png");
const uri = (buf, type) => `data:${type};base64,${buf.toString("base64")}`;

// 꽃 얼굴만 동그랗게 오린다. 작은 아이콘에서는 줄기와 잎이 보이지 않는다.
const [X, Y, R] = [408, 316, 294];
const circle = Buffer.from(`<svg width="${R * 2}" height="${R * 2}"><circle cx="${R}" cy="${R}" r="${R}"/></svg>`);
const cut = await sharp(bomi).extract({ left: X - R, top: Y - R, width: R * 2, height: R * 2 }).composite([{ input: circle, blend: "dest-in" }]).raw().toBuffer({ resolveWithObject: true });
for (let i = 0; i < cut.data.length; i += 4) if (cut.data[i + 1] > cut.data[i]) cut.data[i + 3] = 0; // 꽃잎 밑에 남은 초록 줄기를 지운다
const face = await sharp(cut.data, { raw: cut.info }).png().toBuffer();

const save = (img, name) => img.png({ palette: true, quality: 90 }).toFile(path.join(demo, "public", name));
// 대화 화면의 배경: 봄이가 없는 꽃밭. 긴 화면에서도 끊기지 않게 위로는 하늘을, 아래로는 맨 밑 풀밭(왼쪽 절반과 그 거울상)을 이어 붙인다
const [W, H, G] = [864, 1152, 170]; // 원본 크기와 줄기 아래 풀밭의 높이
const scene = await withoutBomi(path.join(root, "character", "bomi_background.png"));
// 봄이만 따로 흔들 수 있게 꽃밭에서 봄이를 지운다. 지운 자리의 하늘과 언덕은 양옆 색을 이어 칠하고, 풀밭은 옆의 풀을 옮겨 메운다
async function withoutBomi(file) {
  const [size, left, top] = [733, 66, 257]; // 꽃밭 그림 속 봄이의 크기와 자리(app/buddy/page.tsx의 FLOWER와 같다)
  const gray = { raw: { width: W, height: H, channels: 1 } };
  const src = await sharp(file).removeAlpha().raw().toBuffer();
  const shape = await sharp({ create: { width: W, height: H, channels: 4, background: "#0000" } }).composite([{ input: await sharp(bomi).resize(size, size).png().toBuffer(), left, top }]).png().toBuffer();
  const near = await sharp(shape).extractChannel(3).blur(7).raw().toBuffer();
  const hole = near.map((v) => (v > 6 ? 255 : 0));
  const edge = await sharp(hole, gray).blur(5).extractChannel(0).raw().toBuffer(); // 가장자리는 원래 그림과 서서히 섞는다
  const inHole = (x, y) => hole[y * W + x] > 0;
  const wash = Buffer.from(src);
  for (let y = 0; y < H; y++) {
    const a = hole.subarray(y * W, (y + 1) * W).indexOf(255), b = hole.subarray(y * W, (y + 1) * W).lastIndexOf(255);
    if (a < 0) continue;
    const mean = (from, to, c) => {
      let [sum, n] = [0, 0];
      for (let v = Math.max(0, y - 14); v <= Math.min(H - 1, y + 14); v++) for (let x = Math.max(0, from); x <= Math.min(W - 1, to); x++) if (!inHole(x, v)) { sum += src[(v * W + x) * 3 + c]; n++; }
      return n ? sum / n : 0;
    };
    for (let c = 0; c < 3; c++) {
      const [l, r] = [mean(a - 26, a - 1, c), mean(b + 1, b + 26, c)];
      for (let x = a; x <= b; x++) { const k = (x - a) / (b - a || 1); wash[(y * W + x) * 3 + c] = l + (r - l) * k * k * (3 - 2 * k); }
    }
  }
  const soft = await sharp(wash, { raw: { width: W, height: H, channels: 3 } }).blur(14).raw().toBuffer();
  const out = Buffer.from(src);
  const ramp = (v, from, to) => Math.min(1, Math.max(0, (v - from) / (to - from)));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = inHole(x, y) ? 1 : Math.min(1, edge[y * W + x] / 128);
    if (!k) continue;
    const step = y > 790 ? 140 : 250;
    const from = (dir) => { let q = x; for (let i = 0; i < 4; i++) { q = Math.abs(q + dir * step); if (q >= W) q = 2 * W - 2 - q; if (!inHole(q, y)) break; } return (y * W + q) * 3; };
    const [l, r, side, grass] = [from(-1), from(1), ramp(x, 402, 462), ramp(y, 655, 705)];
    for (let c = 0; c < 3; c++) {
      const i = (y * W + x) * 3 + c;
      out[i] = src[i] * (1 - k) + (soft[i] * (1 - grass) + (src[l + c] * (1 - side) + src[r + c] * side) * grass) * k;
    }
  }
  return sharp(out, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
}
const half = await sharp(scene).extract({ left: 0, top: H - G, width: W / 2, height: G }).toBuffer();
const strip = await sharp(half).extend({ right: W / 2, extendWith: "mirror" }).toBuffer();
const flipped = await sharp(strip).flip().toBuffer();
const field = Array.from({ length: 6 }, (_, i) => ({ input: i % 2 ? strip : flipped, left: 0, top: 300 + H + G * i }));
const tall = await sharp(scene).extend({ top: 300, extendWith: "mirror" }).toBuffer();
await sharp({ create: { width: W, height: 300 + H + G * 6, channels: 3, background: "#7d9c48" } }).composite([{ input: tall, left: 0, top: 0 }, ...field]).webp({ quality: 80 }).toFile(path.join(demo, "public", "character", "bomi-scene.webp"));
// 꽃밭 위에 따로 올려 흔드는 봄이. 줄기 밑동은 풀 속으로 옅어진다
const foot = Buffer.from(`<svg width="816" height="816"><linearGradient id="g" x1="0" x2="0" y1="0" y2="1"><stop offset=".94" stop-color="#fff"/><stop offset=".966" stop-color="#fff" stop-opacity="0"/></linearGradient><rect width="816" height="816" fill="url(#g)"/></svg>`);
await sharp(bomi).composite([{ input: foot, blend: "dest-in" }]).webp({ quality: 88 }).toFile(path.join(demo, "public", "character", "bomi-flower.webp"));
// 가입 화면과 홈 버튼의 봄이 얼굴: 줄기 없이 투명 배경
await sharp(face).resize(480, 480).webp({ quality: 88 }).toFile(path.join(demo, "public", "character", "bomi-face.webp"));
// 브라우저 탭: 투명 배경
await save(sharp(face).resize(96, 96), "icon.png");
// 휴대전화 앱 아이콘: 기기가 모서리를 둥글게 자르므로 배경을 채우고 둘레를 비운다
for (const n of [192, 512]) {
  const size = Math.round(n * 0.78);
  const input = await sharp(face).resize(size, size).toBuffer();
  await save(sharp({ create: { width: n, height: n, channels: 4, background: "#fff1c4" } }).composite([{ input }]), `app-icon-${n}.png`);
}

// 글자 로고. 어비세현체 Bold의 '또봄'을 윤곽선으로 바꾼 것이라 글꼴 파일이 없어도 된다. ㅂ 끝의 새싹은 봄이의 잎과 같은 모양이다.
const letters = "M121.1-260.7L137.1-232.6Q165.2-248.7 177.2-248.7L229.4-248.7Q235.7-248.7 245.5-232.6L245.5-208.6Q243.8-200.4 225.4-192.6Q203.8-196.6 189.3-196.6L185.3-196.6Q179.4-196.6 173.3-184.6L173.3-180.5Q175.8-168.5 205.4-168.5L209.3-168.5Q218.4-168.5 225.4-172.6Q253.4-172.6 253.4-132.4Q236.6-116.3 221.3-116.3L181.2-116.3Q166.6-116.3 145.2-132.4Q139.6-112.4 117-112.4L97-112.4Q8.8-112.4 8.8-200.5L8.8-208.6Q8.8-236.7 44.8-256.8L60.9-256.8Q81-256.8 121.1-260.7M125.1-208.6L117-204.6L64.9-204.6Q57-204.6 57-192.6Q57-171.5 121.1-164.5L125.1-172.6L125.1-208.6M149.1-96.2Q173.3-96.2 173.3-32.1L173.3-8.1Q174.5 0 181.2 0L225.4 0Q249.5 0 249.5 24L249.5 36Q242.9 52.1 221.3 52.1L189.3 52.1Q185.3 52.1 185.3 56.1Q64.9 45.3 64.9 28L64.9 16Q64.9-12 89.1-12L121.1-4.1L125.1-12Q121.1-53 121.1-76.2L121.1-80.3Q127.6-96.2 149.1-96.2M273.9-264.4L289.9-276.4Q326.1-276.4 326.1-212.3L378.1-212.3L406.2-216.4L406.2-228.4Q406.2-268.9 430.2-272.5Q454.2-260.6 454.2-232.3Q447.7-116.2 398.1-116.2L390.1-116.2L390.1-84.1Q391.4-76 398.1-76L442.2-76Q463.8-76 470.2-60.1L470.2-52Q470.2-28 450.1-28Q285.9-28 285.9-48Q282-55.1 282-64L282-68.1Q282-73.8 301.9-84.1L322-80.1L334-80.1Q342-80.1 342-88.2L342-108.1Q342-115.3 306-124.2Q273.9-124.2 273.9-264.4M318-12L350.1-12Q362.1-12 362.1-7.9L382-12L418.2-12Q458.2-12 458.2 36Q458.2 111.2 398.1 120.3L382 120.3Q314.1 120.3 314.1 80.1Q306 32.2 306 8.1Q308.8-12 318-12M362.1 36L354.1 40.1Q354.1 72.2 382 72.2Q406.2 72.2 406.2 44.1L406.2 36L374.1 36Q370 36 370 40.1"
  + "M334 -184Q333 -152 362.8 -152L371.2 -152Q400 -152 401 -187Q367 -183 334 -184Z"; // 볼드체는 ㅂ 가운데가 막혀 있어 구멍을 따로 뚫었다
const leaf = (turn, size) => `<path transform="translate(430.2 -269.5) rotate(${turn}) scale(${size})" d="M0 0C6-24 26-36 52-32 50-8 28 8 0 0Z"/>`;
const word = (ink, green) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="4 -322 484 447" role="img" aria-label="또봄"><path d="${letters}" fill="${ink}"/><g fill="${green}">${leaf(12, 0.85)}${leaf(-92, 0.65)}</g></svg>\n`;
const dark = word("#545045", "#2f8f3f");
fs.writeFileSync(path.join(import.meta.dirname, "글자.svg"), dark);
fs.writeFileSync(path.join(import.meta.dirname, "글자_흰색.svg"), word("#ffffff", "#8fd694"));
for (const to of [path.join(demo, "public"), path.join(root, "presentation", "images")]) fs.writeFileSync(path.join(to, "logo.svg"), dark);

// 마스코트와 글자를 함께 놓은 로고
const flower = uri(await sharp(bomi).trim().png().toBuffer(), "image/png");
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1400 }, deviceScaleFactor: 2 });
  await page.setContent(`<style>
    body { margin: 0; } div { display: inline-flex; align-items: center; padding: 20px; } svg { display: block; }
    #wide { gap: 40px; } #wide img { height: 400px; } #wide svg { height: 280px; }
    #tall { flex-direction: column; gap: 28px; } #tall img { height: 460px; } #tall svg { height: 230px; }
  </style><div id="wide"><img src="${flower}">${dark}</div><br><div id="tall"><img src="${flower}">${dark}</div>`);
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  for (const [id, name] of [["wide", "로고_가로.png"], ["tall", "로고_세로.png"]]) {
    const shot = await page.locator(`#${id}`).screenshot({ omitBackground: true });
    await sharp(shot).png({ palette: true, quality: 95 }).toFile(path.join(import.meta.dirname, name));
  }
} finally {
  await browser.close();
}
