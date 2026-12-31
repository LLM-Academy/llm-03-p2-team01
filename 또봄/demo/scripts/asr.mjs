// 말을 기기 안에서 글로 바꾸는 TinyASR(Apache 2.0, https://github.com/dkaraush/tinyasr)의 파일을 public/asr에 받는다. 약 41MB다.
// npm install 뒤에 저절로 실행된다. 받은 파일은 저장소에 올리지 않는다. 받지 못하면 브라우저의 음성 인식만 쓴다.
// 판을 바꾸면 components/asr.ts의 CACHE 이름도 바꾼다. 그래야 이미 받은 휴대전화도 새로 받는다.
import { createHash } from "node:crypto";
import fs from "node:fs";
const from = "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/";
const to = new URL("../public/asr/", import.meta.url);
const files = {
  "web/tinyasr.wasm": "feaf674f85b66ff80243397f3c10f103d5eef92ffae277490601ea45af2eb0e7",
  "web/tinyasr-relaxed.wasm": "02f5b68c069a71596817992adfdfeb1657e979b39fdb9463c48ecbef7acf1e1d",
  "models/ko.tzf.gz": "90628502ceb88b0d06f7d47a0d01f2a2c5be7ff5df940050c8a58837396a24f0",
  "models/silero_vad.onnx.gz": "4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13",
  LICENSE: "cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30",
};
const right = (bytes, sum) => createHash("sha256").update(bytes).digest("hex") === sum;
fs.mkdirSync(to, { recursive: true });
try {
  await Promise.all(Object.entries(files).map(async ([path, sum]) => {
    const file = new URL(path.split("/").at(-1), to);
    if (fs.existsSync(file) && right(fs.readFileSync(file), sum)) return;
    const res = await fetch(from + path, { signal: AbortSignal.timeout(180_000) });
    if (!res.ok) throw new Error(`${path}: ${res.status}`);
    const bytes = Buffer.from(await res.arrayBuffer());
    if (!right(bytes, sum)) throw new Error(`${path}: 내용이 확인해 둔 것과 다르다`);
    fs.writeFileSync(file, bytes);
  }));
} catch (e) {
  console.warn(`TinyASR 파일을 받지 못해 브라우저의 음성 인식만 쓴다. 다시 받기: node scripts/asr.mjs (${e.message})`);
}
