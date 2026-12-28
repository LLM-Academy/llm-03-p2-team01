// [노래잔치] 객석, 박수, 노래 부르기
import assert from "node:assert/strict";
import { open, btn, shot, ok } from "./kit.mjs";

export async function festival({ a }) {
  const f = await open(1);
  // 읽어 주는 소리는 정해 둔 때에 끝난 것으로 한다
  await f.addInitScript(() => { window.read = []; speechSynthesis.speak = (u) => { if (!u.text.trim()) return; window.read.push(u.text); window.endSong = () => u.onend?.(); }; window.heard = []; const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { window.heard.push(this); return play.call(this); }; });
  // 무대 배경음이 실제로 나는지 소리 크기로 확인한다
  await f.addInitScript(() => {
    const Real = window.AudioContext;
    window.ctxs = [];
    window.AudioContext = class extends Real { constructor(...x) { super(...x); window.ctxs.push(this); this.meter = this.createAnalyser(); } get destination() { return this.meter ?? super.destination; } };
    window.level = () => { const c = window.ctxs[0]; if (c?.state !== "running") return 0; const d = new Float32Array(c.meter.fftSize); c.meter.getFloatTimeDomainData(d); return Math.max(...d.map(Math.abs)); };
  });
  const music = () => f.waitForFunction(() => window.level() > 0.02);
  const quiet = () => f.waitForFunction(() => window.ctxs[0]?.state === "suspended");
  await f.goto("/festival");
  // 들어가기 전에는 소리가 나지 않고, 들어가면 객석에 앉아 첫 무대를 본다
  await btn(f, "다정한").waitFor();
  await shot(f, "festival-door");
  assert.deepEqual(await f.evaluate(() => window.read), []);
  // 모습 고르기 → 꾸미기 → 무대, 한 길로만 간다. 모습은 여섯 가지씩이다
  for (const name of ["내 모습 바꾸기", "꾸미기", "잔치 들어가기"]) assert.equal(await btn(f, name).count(), 0, name);
  assert.equal(await f.getByRole("region", { name: "내 모습 고르기" }).locator("button img").count(), 6);
  await shot(f, "festival-look");
  await btn(f, "할아버지").click();
  assert.equal(await btn(f, "잔치 들어가기").count(), 0); // 모습을 고른 뒤에 들어간다
  await btn(f, "할머니").click();
  await btn(f, "점잖은").click();
  // 머리에는 하나만 쓰고, 선글라스와는 함께 쓴다
  await btn(f, "꽃핀").click();
  await btn(f, "선글라스").click();
  await btn(f, "꽃모자").click();
  const on = (name) => btn(f, name).getAttribute("aria-pressed");
  assert.deepEqual([await on("꽃핀"), await on("선글라스"), await on("꽃모자")], ["false", "true", "true"]);
  assert.equal(await btn(f, "진주 목걸이").count(), 0); // 스카프를 두른 캐릭터에는 목걸이를 권하지 않는다
  for (const name of ["중절모", "여름 모자", "반짝이 넥타이"]) assert.equal(await btn(f, name).count(), 0, name); // 할아버지 꾸미기
  await shot(f, "festival-deco");
  await btn(f, "잔치 들어가기").click();
  const seats = f.getByRole("region", { name: "객석" });
  await seats.getByText("나", { exact: true }).waitFor();
  await f.getByRole("heading", { name: "정호 님" }).waitFor(); // 노래가 저장된 순서대로 오른다
  assert.equal(await seats.locator('img[src="/character/full/grandma-classy.webp"]').count(), 1);
  // 관객은 네 명씩 보이고, 더 있으면 버튼으로도 넘긴다
  const seen = () => seats.locator("ul").evaluate((ul) => { const r = ul.getBoundingClientRect(); return [...ul.children].filter((li) => { const q = li.getBoundingClientRect(); return q.left >= r.left - 2 && q.right <= r.right + 2; }).map((li) => li.textContent); });
  const first = await seen();
  assert.deepEqual(await seats.getByRole("listitem").allTextContents(), ["나", "영길", "옥자", "복순", "동수", "순자", "말순"]); // 객석도 저장된 순서, 노래하지 않은 이웃은 맨 뒤
  assert.equal(first.length, 4);
  await btn(f, "다음 관객").click();
  await f.waitForFunction(() => document.querySelector("section[aria-label=객석] ul").scrollLeft > 50);
  await f.waitForTimeout(700);
  assert.notDeepEqual(await seen(), first);
  await btn(f, "이전 관객").click();
  await f.waitForTimeout(700);
  assert.deepEqual(await seen(), first);
  assert.equal(await seats.getByText("정호").count(), 0); // 무대에 선 분은 객석에 없다
  await f.waitForFunction(() => window.read.some((t) => t.includes("흥얼거리다 보면")));
  assert.equal(await seats.getByRole("listitem").count(), 7); // 여덟 명 가운데 한 분은 무대에 있다
  await shot(f, "festival");
  await quiet(); // 이웃이 노래하는 동안에는 배경음이 멎는다
  const clap = await btn(f, "박수 보내기").boundingBox();
  assert.ok(clap.y + clap.height <= (await f.getByRole("navigation", { name: "주요 메뉴" }).boundingBox()).y, "박수 버튼은 내리지 않아도 보여야 한다");
  await btn(f, "박수 보내기").click();
  await btn(f, "박수 보냈어요").waitFor();
  assert.equal(await f.locator(".petal").count(), 60); // 무대에 색종이가 솟는다
  // 박수 소리가 실제로 나고, 노래를 부르러 가면 멎어 녹음에 섞이지 않는다
  await f.waitForFunction(() => window.heard.length === 1 && window.heard[0].src.endsWith("/sound/cheer.wav") && window.heard[0].currentTime > 0);
  await shot(f, "festival-clap");
  const party = async () => [await f.locator(".confetti").count() > 0, await seats.locator(".clap").count()];
  assert.deepEqual(await party(), [false, 0]);
  await f.evaluate(() => window.endSong());
  await f.getByText("곧 다음 분이 올라와요").waitFor();
  assert.deepEqual(await party(), [true, 14]); // 노래가 끝나면 꽃가루가 날리고 관객 일곱 명이 두 손으로 손뼉을 친다
  await shot(f, "festival-party");
  await music(); // 노래 사이에만 나고, 버튼으로 끄고 켠다
  await btn(f, "배경음 끄기").click();
  await quiet();
  await btn(f, "배경음 켜기").click();
  await music();
  await f.getByRole("heading", { name: "영길 님" }).waitFor(); // 누르지 않아도 다음 무대로 간다
  assert.deepEqual(await party(), [false, 0]);
  await f.evaluate(() => { window.heard[0].currentTime = 0; return window.heard[0].play(); });
  await btn(f, "나도 부르기").click();
  assert.ok(await f.evaluate(() => window.heard[0].paused));
  assert.equal(await f.locator("main").getByRole("textbox").count(), 0); // 글자를 치는 칸은 없다
  await quiet(); // 녹음에 섞이지 않는다
  await btn(f, "노래 부르기").click();
  await btn(f, "다 불렀어요").waitFor();
  await f.waitForTimeout(1200);
  await btn(f, "다 불렀어요").click();
  await btn(f, "내 노래 듣기").waitFor();
  await shot(f, "festival-sung");
  await btn(f, "동의하고 저장하기").click();
  await f.getByRole("heading", { name: "내 무대예요" }).waitFor();
  await f.getByText("지금은 나에게만 보여요").waitFor();
  await f.getByText("운영자가 확인하고 있어요").waitFor();
  assert.equal(await seats.getByText("나", { exact: true }).count(), 0);
  await f.getByText("모든 무대가 끝났어요").waitFor(); // 녹음한 목소리가 저절로 끝까지 나온다
  assert.equal(await f.evaluate(() => scrollY), 0, "저장하면 무대가 보여야 한다");
  await music();
  await shot(f, "festival-mine");
  await a.goto("/festival");
  await btn(a, "다정한").waitFor(); // 다시 와도 모습 고르기부터 시작한다
  ok("노래잔치 객석 입장, 박수, 저절로 다음 무대, 저장하면 내 캐릭터가 무대에 서기");
}
