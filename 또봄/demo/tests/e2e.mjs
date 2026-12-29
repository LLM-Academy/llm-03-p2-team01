// 시연 흐름을 화면에서 확인한다. 확인 내용은 기능별로 e2e/ 폴더에 있다.
// 전체: npm run e2e   고친 기능만: npm run e2e -- 편지함 친구   화면 사진: SHOTS=폴더 npm run e2e
// 같은 폴더에서 `npm run dev`가 켜져 있으면 먼저 끈다.
import assert from "node:assert/strict";
import { buddy } from "./e2e/buddy.mjs";
import { backward, narrow } from "./e2e/common.mjs";
import { festival } from "./e2e/festival.mjs";
import { friends } from "./e2e/friends.mjs";
import { games } from "./e2e/games.mjs";
import { home, news } from "./e2e/home.mjs";
import { join } from "./e2e/join.mjs";
import { open, problems, report, start, stop } from "./e2e/kit.mjs";
import { letters, welfare } from "./e2e/letters.mjs";
import { meet } from "./e2e/meet.mjs";
import { admin, care } from "./e2e/settings.mjs";
import { daily, dictation, voice } from "./e2e/story.mjs";

const features = {
  홈: [home, news],
  게임방: [games],
  취미이야기방: [voice, daily, dictation],
  친구: [friends],
  편지함: [welfare, letters],
  새이웃만나기: [meet],
  노래잔치: [festival],
  봄이와이야기하기: [buddy],
  설정: [care, admin],
  가입: [join],
  공통: [backward, narrow],
};
// 앞 검사가 만든 글이나 편지함을 이어서 쓰는 검사
const needs = new Map([[letters, [friends, welfare]], [narrow, [voice, friends, welfare, letters]]]);

const names = process.argv.slice(2).map((n) => n.normalize("NFC"));
const wrong = names.filter((n) => !Object.hasOwn(features, n));
if (wrong.length) {
  console.error(`없는 이름: ${wrong.join(", ")}\n쓸 수 있는 이름: ${Object.keys(features).join(", ")}`);
  process.exit(1);
}
const picked = new Set((names.length ? names : Object.keys(features)).flatMap((n) => features[n]).flatMap((f) => [f, ...(needs.get(f) ?? [])]));

try {
  await start();
  const [a, b, op] = await Promise.all([open(1), open(2), open(9)]);
  const s = { a, b, op };
  const inOrder = async (list) => { for (const f of list) if (picked.has(f)) await f(s); };
  await inOrder([home, games, voice, friends, welfare, letters]);
  // 서로 다른 회원으로 하는 검사는 한꺼번에 한다. 잔치와 안부 알림은 같은 화면을 이어 쓴다
  await Promise.all([[festival, care], [backward], [buddy], [admin], [join], [dictation], [daily], [news], [meet]].map(inOrder));
  await inOrder([narrow]);
  assert.deepEqual(problems, []);
} catch (e) {
  await report(e);
  process.exitCode = 1;
} finally {
  await stop();
}
