// 발표자료의 원본은 사랑방/presentation이다. /presentation 주소로도 열리도록 public에 복사한다.
// 배포 서버에는 demo 폴더만 올라가므로, 원본이 없으면 함께 올린 복사본을 그대로 쓴다.
import fs from "node:fs";
import path from "node:path";

const demo = path.join(import.meta.dirname, "..");
const from = path.join(demo, "..", "presentation");
const to = path.join(demo, "public", "presentation");
if (fs.existsSync(from)) {
  fs.rmSync(to, { recursive: true, force: true });
  fs.cpSync(from, to, { recursive: true });
}
