// 신분증의 숫자를 기기 안에서 읽는 파일을 public/ocr에 복사한다. 다른 회사의 서버에서 내려받지 않게 하려는 것이다.
// npm install 뒤에 저절로 실행된다. 복사한 파일은 저장소에 올리지 않는다.
import fs from "node:fs";
const to = new URL("../public/ocr/", import.meta.url);
const from = (p) => new URL(`../node_modules/${p}`, import.meta.url);
fs.mkdirSync(to, { recursive: true });
for (const p of ["tesseract.js/dist/worker.min.js", "tesseract.js-core/tesseract-core-lstm.wasm.js", "tesseract.js-core/tesseract-core-simd-lstm.wasm.js", "tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js", "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz"]) {
  fs.copyFileSync(from(p), new URL(p.split("/").at(-1), to));
}
