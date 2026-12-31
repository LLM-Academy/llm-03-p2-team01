// 배포할 때 복지 소식을 미리 받아 앱에 함께 넣는다. 배포한 서버는 여러 대이고 저장한 것이 이어지지 않아, 서버마다 따로 받으면 편지함의 빨간 숫자가 서로 다르다.
// 받지 못해도 배포는 이어 간다. 그때는 전처럼 서버가 켜진 뒤에 받는다. 개발하는 컴퓨터에서는 하지 않는다.
import fs from "node:fs";
import path from "node:path";

if (process.env.VERCEL && process.env.WELFARE_API_KEY) {
  const to = path.join(import.meta.dirname, "..", "welfare-seed");
  fs.mkdirSync(to, { recursive: true });
  process.env.TTOBOM_DATA_DIR = to; // lib/welfare.ts가 여기에 welfare.json을 적는다
  try {
    const { refreshWelfare } = await import("../lib/welfare.ts");
    await refreshWelfare();
    const kept = JSON.parse(fs.readFileSync(path.join(to, "welfare.json"), "utf8"));
    console.log(`미리 받은 복지 소식: 혜택 ${kept.items.length}개, 일자리 ${kept.jobs?.length ?? 0}개`);
  } catch (e) {
    console.warn("복지 소식을 미리 받지 못함:", e instanceof Error ? e.name : "알 수 없음");
  }
}
