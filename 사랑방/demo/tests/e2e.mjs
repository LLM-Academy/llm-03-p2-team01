// 시연 흐름을 실제 Chrome과 가짜 마이크로 확인한다. 자료는 임시 폴더에 만들고 끝나면 지운다.
// 같은 폴더에서 `npm run dev`가 켜져 있으면 먼저 끈다. 화면 사진: SHOTS=폴더 npm run e2e
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";

const PORT = 3177;
const URL_ = `http://127.0.0.1:${PORT}`;
const data = fs.mkdtempSync(path.join(os.tmpdir(), "sarangbang-"));
const shots = process.env.SHOTS;
// 진짜 AI를 부르지 않도록 가짜 AI 서버로 보낸다. 요청 내용을 모아 두고, broken이면 오류를 낸다.
const ai = { asked: [], broken: false, talks: [], asleep: false, letters: [], sorts: [] };
const fake = http.createServer((req, res) => {
  let body = "";
  req.on("data", (d) => (body += d)).on("end", () => {
    const asked = JSON.parse(body);
    const rule = asked.systemInstruction.parts[0].text;
    const send = (status, out, wait = 0) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      setTimeout(() => res.end(JSON.stringify(status === 200 ? { candidates: [{ content: { role: "model", parts: [{ text: JSON.stringify(out) }] }, finishReason: "STOP", index: 0 }] } : { error: { code: status, message: "x" } })), wait);
    };
    // 가입 때 말씀 나누기
    if (rule.includes("분류 이름으로 바꾼다")) {
      ai.sorts.push(asked);
      return send(200, { items: rule.includes("어떤 것을 좋아하세요") ? ["등산", "노래", "<b>"] : ["말벗", "낚시 친구", "낚시"] });
    }
    if (rule.includes("짧은 댓글을 단다")) return send(200, { text: "손주 인사가 뜸해 서운하셨겠어요. 들려주셔서 고마워요." });
    if (rule.includes("친구에게 보낼 편지")) {
      ai.letters.push(asked);
      return send(200, { text: "주말에 시장에 같이 가실래요" });
    }
    if (rule.includes("받아쓰기 도우미")) {
      ai.asked.push(asked);
      return send(ai.broken ? 400 : 200, { text: ai.asked.length > 1 ? "요즘 잠이 잘 안 와요. 낮잠은 안 자요. 다들 어떻게 하세요?" : "요즘 잠이 잘 안 와요. 다들 어떻게 하세요?" }, 300);
    }
    // 말동무
    ai.talks.push(asked);
    send(ai.asleep ? 503 : 200, { text: `${asked.contents.at(-1).parts[0].text.slice(0, 20)} 그러셨군요. 조금 더 들려주시겠어요?`, help: "none" }, 300);
  });
});
await new Promise((r) => fake.listen(0, "127.0.0.1", r));
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-H", "127.0.0.1", "-p", String(PORT)], { env: { ...process.env, SARANGBANG_DATA_DIR: data, REQUIRE_ID: "1", GEMINI_API_KEY: "test", GEMINI_MODEL: "", GEMINI_BASE_URL: `http://127.0.0.1:${fake.address().port}` }, stdio: ["ignore", "pipe", "pipe"] });
let out = "";
server.stdout.on("data", (d) => (out += d));
server.stderr.on("data", (d) => (out += d));
let browser;
const problems = [];
const ok = (t) => console.log("✔", t);

async function open(uid, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ["microphone"], baseURL: URL_, ...opts });
  if (uid) await ctx.addCookies([{ name: "sarangbang_demo_user", value: String(uid), url: URL_ }]);
  const page = await ctx.newPage();
  page.setDefaultTimeout(12_000);
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/status of 4\d\d/.test(m.text())) problems.push(m.text()); });
  return page;
}
const btn = (p, name, exact = false) => p.getByRole("button", { name, exact }).first();
// 화투 한 판을 끝까지 한다. 두 장씩 차례로 열어 모든 패의 달을 알아낸 뒤, 아직 덮인 짝을 연다. 틀린 짝은 1.5초 뒤 덮인다.
async function hwatu(p, n) {
  const cards = p.getByRole("button", { name: /덮인 패|월/ });
  assert.equal(await cards.count(), n);
  const label = (i) => cards.nth(i).getAttribute("aria-label");
  const months = [];
  for (let i = 0; i < n; i += 2) {
    await cards.nth(i).click();
    await cards.nth(i + 1).click();
    months.push((await label(i)).split(" ")[0], (await label(i + 1)).split(" ")[0]);
    if (months[i] !== months[i + 1]) await p.getByText("다시 두 장을 골라 보세요.").waitFor();
  }
  for (const m of new Set(months)) {
    const [x, y] = months.flatMap((v, i) => (v === m ? [i] : []));
    if ((await label(x)).startsWith("덮인")) { await cards.nth(x).click(); await cards.nth(y).click(); }
  }
}
// 게임방: 세 게임을 해 보고, 맞히면 3초 뒤 저절로 넘어가며, 뒤로 가면 게임 목록으로 돌아온다
async function games(p) {
  await p.getByRole("heading", { name: "게임방" }).waitFor();
  await btn(p, "화투 짝 맞추기").click();
  await p.getByText("1판 / 5판 · 짝 3쌍").waitFor();
  await hwatu(p, 6);
  await p.getByText(/1판을 다 찾으셨어요! \d+번 만에 찾으셨어요. 3초 뒤 다음 판으로 넘어가요./).waitFor();
  // 아무것도 누르지 않아도 다음 판으로 넘어가고 패가 늘어난다
  await p.getByText("2판 / 5판 · 짝 4쌍").waitFor();
  await hwatu(p, 8);
  await btn(p, "다음 판 바로 하기").click();
  await p.getByText("3판 / 5판 · 짝 5쌍").waitFor();
  assert.equal(await p.getByRole("button", { name: /덮인 패/ }).count(), 10);
  await btn(p, "다른 게임 고르기").click();
  await btn(p, "속담 이어 말하기").click();
  for (let i = 0; i < 5; i++) {
    await p.getByText(`${i + 1}번째 문제 / 5문제`).waitFor();
    await p.locator("main [data-choice]").first().click();
    const said = await p.getByRole("status").textContent();
    // 맞히면 3초 뒤 저절로 넘어가고, 틀리면 정답을 보여 주고 버튼을 기다린다
    if (said.startsWith("맞았어요!")) assert.match(said, i === 4 ? /3초 뒤 결과를 보여 드려요/ : /3초 뒤 다음 문제로 넘어가요/);
    else { await p.waitForTimeout(3500); assert.match(await p.getByRole("status").textContent(), /^정답은/); await btn(p, i === 4 ? "결과 보기" : "다음 문제").click(); }
  }
  await p.getByText(/5문제 가운데 \d개 맞히셨어요/).waitFor();
  await btn(p, "다른 게임 고르기").click();
  await btn(p, "빨리 보고 고르기").click();
  // 버튼 없이 3, 2, 1을 센 뒤 그림이 하나에 1초씩 차례로 나온다. 단계마다 그림이 하나씩, 보기는 본 그림 + 2개
  const quick = async (n) => {
    await p.getByText(`${n}단계 / 5단계 · 그림 ${n}개를 하나에 1초씩 보여요`).waitFor();
    await p.getByText("곧 그림이 나와요. 잘 봐 두세요.").waitFor();
    const seen = [];
    for (let k = 0; k < n; k++) seen.push(await p.locator(`main [role=img][data-at="${k}"]`).getAttribute("aria-label"));
    await p.locator("main [aria-pressed]").first().waitFor();
    assert.equal(await p.locator("main [aria-pressed]").count(), n + 2);
    for (const name of seen) await btn(p, name, true).click();
    if (n > 1) await btn(p, "다 골랐어요").click();
    await p.getByText(`다 맞았어요! 3초 뒤 다음 단계로 넘어가요.`).waitFor();
  };
  assert.equal(await btn(p, "그림 보기").count(), 0);
  await quick(1);
  await quick(2); // 다 맞히면 아무것도 누르지 않아도 다음 단계로 넘어간다
  await p.getByText("3단계 / 5단계 · 그림 3개를 하나에 1초씩 보여요").waitFor();
  // 휴대폰 뒤로 가기는 게임만 닫고 게임방에 남는다
  await p.goBack();
  await p.getByRole("heading", { name: "게임방" }).waitFor();
}
const shot = (p, name) => (shots ? p.screenshot({ path: path.join(shots, `${name}.png`), fullPage: true }) : null);
// 정해 둔 말을 차례로 알아듣는 가짜 음성 인식기
const listen = (p, said) => p.addInitScript((lines) => {
  window.say = lines;
  window.SpeechRecognition = window.webkitSpeechRecognition = class {
    start() { const t = lines.shift(); this.t = setTimeout(() => { if (t) this.onresult({ results: [{ isFinal: true, 0: { transcript: t } }] }); this.t = setTimeout(() => this.onend(), t ? 50 : 60_000); }, 50); }
    stop() { clearTimeout(this.t); this.onend(); }
    abort() { clearTimeout(this.t); }
  };
}, said);
const denied = async (p) => p.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("no", "NotAllowedError")); });

try {
  for (let i = 0; ; i++) {
    if (await fetch(`${URL_}/api/session`).then((r) => r.ok, () => false)) break;
    if (i > 120 || server.exitCode !== null) throw new Error(`서버가 켜지지 않았어요\n${out}`);
    await new Promise((r) => setTimeout(r, 250));
  }
  browser = await chromium.launch({ channel: "chrome", args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required"] });
  const [a, b, op] = await Promise.all([open(1), open(2), open(9)]);

  await a.goto("/");
  await a.getByText("오늘의 복지 소식").waitFor();
  await a.evaluate(() => document.fonts.ready);
  assert.deepEqual(await a.evaluate(() => [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.weight).sort()), ["400", "700", "800"], "나눔스퀘어 세 굵기");
  await shot(a, "home");
  assert.deepEqual((await a.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link").allTextContents()).map((t) => t.replace(/\d.*/, "")), ["홈", "친구", "편지함", "설정"]);
  await a.locator("header").getByRole("link", { name: /내 소식/ }).waitFor();
  assert.equal(await a.getByText("시연용").count(), 0);
  const four = a.getByRole("navigation", { name: "오늘의 이야기" }).getByRole("link");
  assert.deepEqual(await four.allTextContents(), ["방이와 이야기하기심심할 때 AI 말동무", "새 이웃 만나기사진 보며 친구 찾기", "취미 이야기방", "게임방"]);
  const tabs = await Promise.all((await four.all()).map((t) => t.boundingBox()));
  const wide = tabs.splice(0, 2); // 위의 두 칸은 두 칸 너비
  assert.ok(wide[0].y + wide[0].height < wide[1].y && wide[1].y + wide[1].height < tabs[0].y && wide.every((t) => t.x === tabs[0].x && Math.abs(t.width - (tabs[1].x + tabs[1].width - tabs[0].x)) < 2), "위의 두 칸은 한 줄에 하나씩 넓어야 한다");
  assert.ok(tabs[0].y === tabs[1].y && tabs[0].x < tabs[1].x && Math.abs(tabs[0].width - tabs[1].width) < 3, "마지막 줄은 두 칸이어야 한다");
  const welfare = await a.getByRole("link", { name: /오늘의 복지 소식/ }).boundingBox();
  const strip = await a.getByRole("region", { name: "사기 조심" }).boundingBox();
  const menu = await a.getByRole("navigation", { name: "주요 메뉴" }).boundingBox();
  const spare = menu.y - tabs[1].y - tabs[1].height;
  assert.ok(spare >= 0 && spare <= 24 && strip.y >= menu.y, `네 칸이 첫 화면을 채워야 한다 (남는 높이 ${spare}px)`);
  assert.ok(tabs[1].y + tabs[1].height < strip.y && strip.y < welfare.y, "탭, 사기 조심, 복지 소식 순서여야 한다");
  // 낮은 화면에서도 네 칸이 첫 화면에 모두 보인다
  for (const height of [740, 660]) {
    await a.setViewportSize({ width: 390, height });
    const [end, nav] = await Promise.all([four.last(), a.getByRole("navigation", { name: "주요 메뉴" })].map((x) => x.boundingBox()));
    assert.ok(end.y + end.height <= nav.y, `${height}px 화면에서 네 칸이 잘린다`);
    if (shots) await a.screenshot({ path: path.join(shots, `home-${height}.png`) });
  }
  // 좁은 휴대전화에서도 알림이 한 줄에 들어가고 네 칸이 모두 보인다
  await a.setViewportSize({ width: 320, height: 700 });
  const [low, bar] = await Promise.all([four.last(), a.getByRole("navigation", { name: "주요 메뉴" })].map((x) => x.boundingBox()));
  assert.ok(low.y + low.height <= bar.y + 1, "320px에서 네 칸이 첫 화면에 들어가야 한다");
  await a.setViewportSize({ width: 390, height: 844 });
  assert.equal(await a.getByRole("button", { name: /말로 쓰기|직접 작성/ }).count(), 0);
  await four.filter({ hasText: "게임방" }).click();
  await a.waitForURL(/games/);
  await games(a);
  // 고민방은 없어졌다
  assert.equal((await a.goto("/lounge")).status(), 404);
  await a.goto("/memory");
  // 올리기 버튼은 목록을 내려도 하단 메뉴 바로 위 같은 자리에 떠 있다
  await a.getByRole("article").first().waitFor();
  const lowerMenu = await a.getByRole("navigation", { name: "주요 메뉴" }).boundingBox();
  for (const to of [0, 600, 99999]) {
    await a.evaluate((y) => scrollTo(0, y), to);
    const up = await btn(a, "글쓰기").boundingBox();
    assert.ok(up.height < 70 && up.y + up.height <= lowerMenu.y && lowerMenu.y - up.y - up.height < 20, `올리기 버튼 자리 ${to}: ${up.y}`);
  }
  await btn(a, "옛 부산 이야기 보기").click();
  await btn(a, "내 추억 말하기").click();
  // 말로 쓰기와 직접 작성은 좌우로 나란히 있고, 목소리를 그대로 올리는 버튼은 없다
  const [say, type] = [await btn(a, "눌러서 말로 쓰기").boundingBox(), await btn(a, "직접 작성할게요").boundingBox()];
  assert.ok(say.y === type.y && say.height === type.height && say.x + say.width < type.x, "말로 쓰기와 직접 작성 자리");
  assert.equal(await a.getByRole("button", { name: "목소리 그대로 올리기" }).count(), 0);
  // 예전에 목소리로 올린 이야기는 계속 들을 수 있다. 녹음 화면은 노래잔치에서 확인한다
  const sent = await a.evaluate(async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const r = new MediaRecorder(stream, { mimeType: "audio/webm;codecs=opus" });
    const parts = [];
    r.ondataavailable = (e) => parts.push(e.data);
    r.start();
    await new Promise((done) => setTimeout(done, 1600));
    await new Promise((done) => { r.onstop = done; r.stop(); });
    stream.getTracks().forEach((t) => t.stop());
    const mediaId = (await (await fetch("/api/media?purpose=talk&ms=1600", { method: "POST", body: new Blob(parts, { type: r.mimeType }) })).json()).id;
    const promptId = (await (await fetch("/api/memory")).json()).today;
    const body = JSON.stringify({ text: "", mediaId, promptId, key: crypto.randomUUID() });
    return Promise.all([1, 2].map(() => fetch("/api/posts", { method: "POST", headers: { "content-type": "application/json" }, body }).then((x) => x.status)));
  });
  assert.deepEqual(sent, [200, 200]);
  await a.reload();
  await a.locator("h1").waitFor();
  const posts = (await (await a.request.get("/api/memory")).json()).posts.filter((p) => p.author.id === 1 && p.voice); // 예전 고민 글(목소리 없음)은 빼고 센다
  assert.equal(posts.length, 1);
  const { id: postId, voice } = posts[0];
  const seconds = await b.goto("/").then(() => b.evaluate(async (u) => (await new AudioContext().decodeAudioData(await (await fetch(u)).arrayBuffer())).duration, `/api/media/${voice.id}`));
  assert.ok(seconds > 1, `녹음 길이 ${seconds}`);
  const part = await b.request.get(`/api/media/${voice.id}`, { headers: { Range: "bytes=0-9" } });
  assert.equal(part.status(), 206);
  assert.equal((await part.body()).length, 10);
  ok("목소리 이야기를 두 번 보내도 한 번 게시, 새로고침 후 다른 회원이 재생");

  await denied(b);
  await b.goto("/festival");
  for (const name of ["다정한", "잔치 들어가기", "나도 부르기", "노래 부르기"]) await btn(b, name).click();
  await b.getByText("마이크를 쓸 수 없어요").waitFor();
  await b.goto(`/posts/${postId}`);
  // 답장 쓰기는 글을 내리지 않아도 보이고, 누르면 쓰는 칸이 첫 화면에 열린다
  assert.ok(await btn(b, "댓글 쓰기").evaluate((e) => { const r = e.getBoundingClientRect(); return scrollY === 0 && r.top > 0 && r.bottom < innerHeight; }));
  await btn(b, "댓글 쓰기").click();
  assert.ok(await btn(b, "눌러서 말로 쓰기").evaluate((e) => e.getBoundingClientRect().bottom < innerHeight / 2 + 100));
  await btn(b, "직접 작성할게요").click();
  await b.getByRole("textbox").fill("저희도 그래요. 먼저 전화해 보셨어요?");
  // 쓰고 나면 올리기 버튼이 화면을 내리지 않아도 하단 메뉴 위에 보인다
  assert.ok(await btn(b, "댓글 올리기").evaluate((e) => { const r = e.getBoundingClientRect(); return r.top > 0 && r.bottom <= document.querySelector("nav").getBoundingClientRect().top; }));
  await shot(b, "reply-write");
  await btn(b, "댓글 올리기").click();
  // 올린 뒤에는 내 답장과 올렸다는 말이 함께 보인다
  const sentReply = b.getByRole("article").filter({ hasText: "저희도 그래요." });
  await sentReply.getByText("내 댓글", { exact: true }).waitFor();
  await b.waitForFunction(() => { const e = [...document.querySelectorAll("[role=status]")].find((x) => x.textContent === "댓글을 올렸어요."); if (!e) return false; const r = e.getBoundingClientRect(); return r.top > 0 && r.bottom < document.querySelector("nav").getBoundingClientRect().top; });
  if (shots) await b.screenshot({ path: `${shots}/reply-done.png` });
  await shot(b, "post");
  ok("마이크를 거절해도 글로 답장");

  await a.goto("/inbox");
  await a.getByText("2,140걸음").waitFor();
  assert.equal(await a.getByText("친구가 되고 싶어 해요").count(), 0);
  await shot(a, "inbox");
  await a.goto("/friends");
  await a.locator("[aria-controls=finder]").filter({ hasText: "받은 요청 1개" }).waitFor();
  assert.equal(await a.getByText("말순 님이 친구가 되고 싶어 해요").isVisible(), false);
  const sizeOf = (name) => a.getByRole("heading", { name, exact: true }).evaluate((e) => getComputedStyle(e).fontSize);
  assert.equal(await sizeOf("내 친구"), await sizeOf("친구"));
  await shot(a, "friends-folded");
  await a.locator("[aria-controls=finder]").click();
  await shot(a, "friends-open");
  assert.deepEqual(await a.locator("#finder article button").allTextContents(), ["친구 할래요", "다음에요"]);
  await btn(a, "친구 할래요").click();
  await a.getByText("말순 님과 친구가 됐어요.").waitFor();
  assert.equal(new URL(a.url()).pathname, "/friends"); // 수락해도 편지함으로 넘어가지 않는다
  ok("박금자 혼자서 받은 친구 요청 수락");

  await a.goto("/friends");
  const picks = a.getByRole("article").filter({ hasText: "나와 같은 점" });
  await a.locator("[aria-controls=picks]").filter({ hasText: "추천 친구" }).filter({ hasText: "3명" }).waitFor();
  assert.equal(await picks.first().isVisible(), false);
  await a.locator("[aria-controls=picks]").click();
  await picks.first().waitFor();
  assert.equal(await picks.count(), 3);
  await shot(a, "friends");
  await picks.filter({ hasText: "정호" }).getByRole("button", { name: "친구 요청하기" }).click();
  assert.equal(await a.getByText(/예시|아는 분/).count(), 0);
  await btn(a, "직접 작성할게요").click();
  await a.getByRole("textbox").fill("시장에 가시면 꼭 들르는 가게가 있으세요? 저는 두부 가게요.");
  await shot(a, "greeting");
  await btn(a, "친구 요청 보내기").click();
  await picks.nth(1).waitFor();
  await a.locator("[aria-controls=finder]").click();
  await a.getByRole("heading", { name: "보낸 요청" }).waitFor();
  await b.goto("/friends");
  await b.locator("[aria-controls=finder]").click();
  await btn(b, "친구 할래요").click();
  await b.getByText("박금자 님과 친구가 됐어요.").waitFor();
  await b.locator(".item").filter({ hasText: "박금자 님" }).getByRole("link", { name: "편지함 열기" }).click();
  await b.waitForURL(/letters\/\d/);
  await btn(b, "편지 쓰기").click();
  await b.getByText("친구에게는 글만 가요").waitFor();
  assert.equal(await b.getByRole("button", { name: "목소리 그대로 올리기" }).count(), 0);
  await btn(b, "직접 작성할게요").click();
  await b.getByRole("textbox").fill("저는 어묵 가게요.");
  await shot(b, "letter-write");
  await btn(b, "편지 보내기").click();
  await btn(b, "네, 보낼게요").click();
  await b.getByText("편지가 박금자 님께 도착했어요.").waitFor();
  const box = new URL(b.url()).pathname;
  // 답장은 한 번만. 친구의 편지가 오면 다시 쓸 수 있다
  await b.getByText("답장은 한 번만 보낼 수 있어요.").waitFor();
  assert.equal(await b.getByRole("button", { name: "편지 쓰기" }).count(), 0);
  await a.request.post(`/api/mailbox/${box.split("/").at(-1)}/letters`, { data: { text: "저는 두부가 좋아요.", key: "turn" } });
  await btn(b, "편지 쓰기").waitFor();
  // 말로 쓴 편지. 읽어주는 소리는 어떤 글을 읽었는지만 적어 둔다.
  const v = await open(2);
  await listen(v, ["어 그 주말에 주말에 시장에 같이 가실래요"]);
  await v.goto(box);
  await btn(v, "다 봤어요").click(); // 저절로 열린 편지를 닫는다
  await btn(v, "편지 쓰기").click();
  await btn(v, "눌러서 말로 쓰기").click();
  await v.getByText("친구가 보낸 편지는 AI에 보내지 않아요").waitFor();
  await shot(v, "letter-consent");
  assert.equal(ai.letters.length, 0);
  await btn(v, "동의하고 말하기").click();
  await v.getByText("어 그 주말에").waitFor();
  await btn(v, "다 말했어요").click();
  // 말로 쓴 편지는 AI가 정리해 보여주고, 말한 그대로로 되돌릴 수 있다. 친구가 보낸 편지는 보내지 않는다
  await v.getByText("AI가 이렇게 정리했어요").waitFor();
  assert.equal(await v.getByRole("textbox").inputValue(), "주말에 시장에 같이 가실래요");
  assert.ok(ai.letters.length === 1 && !JSON.stringify(ai.letters[0].contents).includes("두부"));
  await shot(v, "letter-tidy");
  await btn(v, "말한 그대로 보기").click();
  assert.equal(await v.getByRole("textbox").inputValue(), "어 그 주말에 주말에 시장에 같이 가실래요");
  await btn(v, "정리한 글로 보기").click();
  await btn(v, "편지 보내기").click();
  await btn(v, "네, 보낼게요").click();
  await v.getByText("편지가 박금자 님께 도착했어요.").waitFor();
  await v.context().close();
  const r = await open(1);
  await r.addInitScript(() => { window.read = []; speechSynthesis.speak = (u) => { window.read.push(u.text); window.now = u; }; });
  let broken = true; // 처음 한 번은 편지를 열지 못한다
  await r.route("**/api/letters/*/open", (x) => { if (!broken) return x.continue(); broken = false; return x.fulfill({ status: 409, json: { error: "잠시 뒤에 다시 눌러 주세요." } }); });
  // 새 편지는 편지함 탭의 숫자로 알리고, 목록에서 골라 들어간다
  await r.goto("/");
  await r.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link", { name: /편지함.*3\s*통의 새 편지/ }).click();
  await r.waitForURL(/letters$/);
  const row = r.locator("main").getByRole("link", { name: /정호 님.*새 편지가 왔어요/ });
  await row.waitFor();
  await shot(r, "mailbox");
  await row.click();
  await r.waitForURL(/letters\/\d/);
  // 저절로 열지 못하면 큰 봉투를 눌러 연다
  const seal = r.getByRole("button", { name: "편지를 눌러보세요!" });
  await seal.waitFor();
  assert.equal(await seal.count(), 1);
  assert.equal(await r.getByText("주말에 시장에").count() + await r.getByText("저는 어묵 가게요.").count() + await r.getByText("저는 두부가 좋아요.").count(), 0); // 열기 전에는 내용이 없다
  await shot(r, "letter-new");
  // 누르면 편지지가 펼쳐지고 읽어 준다. 끝까지 읽으면 다음 편지가 저절로 열린다
  const sheet = r.getByRole("heading", { name: "정호 님이 보낸 편지" });
  await seal.click();
  await sheet.waitFor();
  await r.waitForFunction(() => window.read.filter((t) => t.includes("저는 어묵 가게요.")).length === 1);
  await shot(r, "letter");
  await r.evaluate(() => window.now.onend());
  await r.getByText("다음 편지를 보여 드릴게요.").waitFor();
  // 마지막 편지까지 읽으면 저절로 대화창으로 돌아와 글로 남는다
  await r.waitForFunction(() => window.read.filter((t) => t.includes("주말에 시장에")).length === 1);
  await r.evaluate(() => window.now.onend());
  await r.getByText("대화 화면으로 돌아갈게요.").waitFor();
  await r.getByRole("heading", { name: "정호 님", exact: true }).waitFor();
  const old = r.getByRole("listitem").filter({ hasText: "주말에 시장에 같이 가실래요" });
  await old.getByRole("button", { name: "듣기" }).click(); // 말풍선 옆 스피커로 다시 듣기
  assert.equal(await r.evaluate(() => window.read.filter((t) => t.includes("주말에 시장에")).length), 2);
  // 이미 읽은 대화는 봉투 없이 바로 대화창이 열린다
  await r.goto(box);
  await r.getByText("저는 어묵 가게요.").waitFor();
  assert.equal(await seal.count(), 0);
  await btn(r, "편지 쓰기").click();
  await r.getByRole("heading", { name: "정호 님께 편지 쓰기" }).waitFor();
  await btn(r, "뒤로").click();
  await btn(r, "편지 쓰기").click();
  await btn(r, "직접 작성할게요").click();
  await r.getByRole("textbox").fill("저도 가고 싶어요.");
  await btn(r, "편지 보내기").click();
  await btn(r, "네, 보낼게요").click();
  await r.getByText("편지가 정호 님께 도착했어요.").waitFor();
  await r.waitForFunction(() => innerHeight + scrollY >= document.documentElement.scrollHeight - 2); // 도착 안내가 하단 메뉴에 가리지 않는다
  await shot(r, "letters-read");
  // 내가 쓴 편지를 지우면 대화 화면에서 사라진다
  const own = r.getByRole("listitem").filter({ hasText: "저도 가고 싶어요." });
  await own.getByText("더 보기").click();
  await own.getByRole("button", { name: "이 편지 지우기" }).click();
  await own.getByRole("button", { name: "지울게요" }).click();
  await own.waitFor({ state: "detached" });
  // 대화창을 보는 중에 온 편지는 말풍선 자리에 봉투로 오고, 읽다가 뒤로 가면 대화창으로 돌아온다
  await b.request.post(`/api/mailbox/${box.split("/").at(-1)}/letters`, { data: { text: "내일 봬요.", key: "late" } });
  await r.getByRole("listitem").filter({ has: seal }).waitFor();
  await r.waitForTimeout(1500);
  assert.equal(await sheet.count() + await r.getByText("내일 봬요.").count(), 0); // 누르기 전에는 열리지 않는다
  const sealBox = await seal.boundingBox(), navBox = await r.getByRole("navigation", { name: "주요 메뉴" }).boundingBox();
  assert.ok(sealBox.y >= 0 && sealBox.y + sealBox.height <= navBox.y, "새 봉투가 화면에 보여야 한다");
  await shot(r, "letters");
  await seal.click();
  await sheet.waitFor();
  await r.goBack();
  await r.getByText("내일 봬요.").waitFor();
  assert.equal(await seal.count(), 0);
  // 새 편지가 있는 대화를 누르면 아무것도 더 누르지 않아도 편지가 열리고 읽어 준다
  for (const [who, text, key] of [[r, "몇 시에 갈까요?", "ask"], [b, "장바구니 챙길게요.", "later"]]) assert.ok((await who.request.post(`/api/mailbox/${box.split("/").at(-1)}/letters`, { data: { text, key } })).ok());
  await r.goto("/letters");
  await row.click();
  await sheet.waitFor();
  await r.waitForFunction(() => window.read.some((t) => t.includes("장바구니 챙길게요.")));
  await shot(r, "letter-auto");
  await btn(r, "다 봤어요").click();
  await r.getByRole("heading", { name: "정호 님", exact: true }).waitFor();
  assert.deepEqual([ai.asked.length, ai.letters.length], [0, 1]); // 직접 쓴 편지는 AI에 보내지 않는다
  await r.context().close();
  await a.goto(box);
  await a.getByText("저는 어묵 가게요.").waitFor();
  ok("인사 제안을 고쳐 보내고 수락 후 글과 말로 편지 쓰기, 봉투를 눌러 펼치고 다 읽으면 글로 남기");

  const festival = async () => {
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
    await a.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link", { name: "설정" }).click();
    await a.getByRole("link", { name: "자녀 연락처 등록" }).click();
    await a.locator("#care-name").fill("큰딸");
    await a.locator("#care-phone").fill("010-0000-0000");
    await a.locator("#agree").check();
    await a.locator("#told").check();
    await btn(a, "안부 알림 켜기").click();
    await btn(a, "오늘 3걸음으로").click();
    await a.getByText("오늘 걸음: 3보").waitFor();
    await btn(a, "저녁 8시로").click();
    await btn(a, "네, 괜찮아요").waitFor();
    await a.goto("/");
    await a.getByText("박금자 님, 오늘 괜찮으세요?").waitFor();
    await shot(a, "care-ask");
    await a.goto("/care");
    await btn(a, "답 없이 밤 10시로").click();
    await a.getByText("큰딸에게 보낼 문자").waitFor();
    await shot(a, "care-sent");
    ok("3걸음 → 본인 확인 → 답이 없을 때 자녀 문자");
  };
  const admin = async () => {
    // 메뉴에는 없는 /demo에서 운영자로 바꿨다가 돌아올 수 있는지 확인
    await op.goto("/demo");
    await btn(op, "박금자 화면 보기").click();
    await op.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link", { name: "설정" }).click();
    await op.getByRole("heading", { name: "설정" }).waitFor();
    assert.equal(await op.getByText("시연용").count(), 0);
    await op.goto("/demo");
    await op.getByRole("heading", { name: "시연용 가상 데이터" }).waitFor();
    await shot(op, "demo-tab");
    await btn(op, "사랑방 운영자 화면 보기").click();
    await op.waitForURL(/admin/);
    await op.getByText("40%").first().waitFor();
    await shot(op, "admin");
    await btn(op, "승인하기").click();
    await op.getByText("화분에게 불러 주는 노래").waitFor({ state: "detached" });
    ok("운영 화면 반복 교류율 40%, 작품 승인");
  };
  const joinFlow = async () => {
    const n = await open(0);
    // 질문을 읽으면 곧 끝난 것으로 하고, 말은 window.say에 넣을 때 들린다
    await n.addInitScript(() => {
      window.read = []; window.say = [];
      speechSynthesis.speak = (u) => { window.read.push(u.text); setTimeout(() => u.onend?.(), 60); };
      window.SpeechRecognition = window.webkitSpeechRecognition = class {
        start() { this.t = setInterval(() => { const t = window.say.shift(); if (t) { clearInterval(this.t); this.onresult({ results: [{ isFinal: true, 0: { transcript: t } }] }); } }, 30); }
        stop() { clearInterval(this.t); this.onend(); }
        abort() { clearInterval(this.t); }
      };
    });
    await n.goto("/onboarding");
    const tell = (said) => n.evaluate((t) => window.say.push(t), said);
    const reply = async (said) => { await tell(said); await n.getByText(said, { exact: true }).waitFor(); await btn(n, "다 말했어요").click(); };
    const asks = (k) => n.getByText(`질문 ${k} / 5`).waitFor();
    const spoken = () => n.evaluate(() => window.read);
    // 첫 질문은 나이다. 큰 칸 두 개 중에서 누르고, 네를 누르면 바로 별명으로 간다
    const box = (name) => n.getByRole("button", { name, exact: true });
    await asks(1);
    for (const name of ["네", "아니요"]) assert.ok((await box(name).boundingBox()).height >= 150);
    await shot(n, "onboarding-age");
    await box("아니요").click();
    await n.getByText("만 65세 이상 어르신을 위한 곳").waitFor();
    await box("네").click();
    await asks(2);
    await btn(n, "시작하기", true).waitFor();
    assert.equal(await n.getByText("동의").count(), 0); // 가입할 때는 동의를 묻지 않는다
    await shot(n, "onboarding");
    assert.deepEqual(await spoken(), []); // 누르기 전에는 읽지도 듣지도 않는다
    await btn(n, "시작하기", true).click();
    // 한 번 누르면 묻고, 듣고, 2초 조용하면 아무것도 누르지 않아도 다음 질문으로 간다
    await tell("박금자라고 불러 주세요");
    await n.getByText("박금자라고 불러 주세요", { exact: true }).waitFor();
    const from = Date.now();
    await shot(n, "onboarding-say");
    await asks(3);
    assert.ok(Date.now() - from > 1500 && Date.now() - from < 4000, `조용한 시간 ${Date.now() - from}ms`);
    assert.ok((await spoken())[0].includes("어떻게 불러 드릴까요"));
    // 앞으로 돌아가 나이를 다시 눌러도 적어 둔 별명은 남는다
    await n.evaluate(() => history.go(-2));
    await asks(1);
    assert.equal(await box("네").getAttribute("aria-pressed"), "true");
    await box("네").click();
    await asks(2);
    await n.getByText("박금자", { exact: true }).waitFor();
    await btn(n, "맞아요").click();
    await asks(3);
    assert.ok((await spoken()).at(-1).includes("어떤 것을 좋아하세요"));
    // 길게 말씀하셔도 AI가 분류로 나누고, 이상한 이름은 버린다
    assert.equal(ai.sorts.length, 0);
    // 좋아하는 것은 3초 기다린다
    const likes = "일요일마다 산에 가고 저녁에는 노래를 따라 불러요";
    await tell(likes);
    await n.getByText(likes, { exact: true }).waitFor();
    const since = Date.now();
    await asks(4);
    assert.ok(Date.now() - since > 2500 && Date.now() - since < 5500, `좋아하는 것의 조용한 시간 ${Date.now() - since}ms`);
    assert.ok((await spoken()).at(-1).startsWith("등산, 노래, 적어 두었어요.")); // 어떻게 적었는지 소리로 알려 드린다
    assert.ok(ai.sorts[0].systemInstruction.parts[0].text.includes("화초"));
    // 주소는 구까지만 남기며 AI에 보내지 않는다. 세 번 못 알아들으면 멈추고 버튼을 보여준다
    for (let k = 0; k < 3; k++) await reply("우리 집에 살지");
    await btn(n, "눌러서 말하기").click();
    await reply("해운대구 우동 1408번지 살아요");
    await asks(5);
    assert.equal(ai.sorts.length, 1);
    // 휴대폰 뒤로 가기는 앞 질문으로 돌아가고 답은 남아 있다
    await n.evaluate(() => history.back());
    await asks(4);
    await n.getByText("해운대구", { exact: true }).waitFor();
    await shot(n, "onboarding-2");
    await btn(n, "맞아요").click();
    await asks(5);
    await reply("적적해서 이야기 나눌 사람이요");
    await n.getByText("마지막 확인").waitFor();
    assert.deepEqual(await n.locator("dl dd.break-all").allTextContents(), ["만 65세 이상", "박금자", "등산, 노래", "해운대구", "말벗, 낚시 친구"]);
    // 버튼은 둘뿐이고, 별명만 바꾸면 바로 마지막 화면으로 돌아온다
    assert.deepEqual(await n.locator("form button").allTextContents(), ["별명을 바꿀래요", "사랑방 들어가기"]);
    assert.equal(await n.getByText("동의").count(), 0);
    await shot(n, "onboarding-5");
    await btn(n, "별명을 바꿀래요").click();
    await asks(2);
    await reply("박금자라고 불러 주세요");
    await n.getByText("마지막 확인").waitFor();
    await btn(n, "사랑방 들어가기").click();
    // 별명이 겹치면 별명만 다시 여쭙는다
    await n.getByText("이미 있는 별명이에요").waitFor();
    await reply("해운대댁이라고 해 주세요");
    await n.getByText("마지막 확인").waitFor();
    await btn(n, "사랑방 들어가기").click();
    await n.getByRole("link", { name: "게임방" }).waitFor();
    const { me } = await (await n.request.get("/api/session")).json();
    assert.deepEqual([me.nick, me.interests, me.relation, me.gu, me.showGu, me.recommend, me.speech], ["해운대댁", ["등산", "노래"], ["말벗", "낚시 친구"], "해운대구", false, false, false]);
    // 새 분류는 설정에서도 보이고 저장된다
    await n.goto("/settings");
    await n.getByText("내 정보 고치기").click();
    for (const t of ["등산", "낚시 친구"]) assert.equal(await btn(n, t).getAttribute("aria-pressed"), "true");
    for (const t of ["언제 이야기하기 좋으세요?", "나이대"]) assert.equal(await n.getByText(t).count(), 0);
    // 팝업에서 고치면 닫히고, 설정의 글에 바로 보인다
    await btn(n, "밥 친구").click();
    await btn(n, "저장하기").click();
    await n.getByRole("dialog").waitFor({ state: "detached" });
    await n.getByText("저장했어요.").waitFor();
    await n.getByText("말벗, 낚시 친구, 밥 친구", { exact: true }).waitFor();
    // 자녀 연락처 등록까지 한 화면에 보인다
    await n.reload();
    const care = await n.getByRole("link", { name: "자녀 연락처 등록" }).boundingBox();
    const menu = await n.getByRole("navigation", { name: "주요 메뉴" }).boundingBox();
    assert.ok(care.height >= 96 && care.y + care.height <= menu.y, `자녀 연락처 칸 ${care.y + care.height} / ${menu.y}`);
    await shot(n, "settings-390");
    ok("묻고 듣고 저절로 넘어가는 다섯 질문, 분류와 시·군·구, 가입");
    // 글을 쓰려고 하면 그때 동의와 본인 확인을 받는다. 읽는 것은 그냥 된다
    await n.goto("/memory");
    await btn(n, "글쓰기").click();
    await n.getByText("본인 확인이 한 번 필요해요").waitFor();
    await shot(n, "gate");
    await n.getByRole("link", { name: "본인 확인하기" }).click();
    await btn(n, "동의하고 계속하기").click();
    await n.getByText("두 가지에 동의하셔야").waitFor();
    await n.locator("#share").click();
    await n.locator("#card").click();
    await shot(n, "verify-agree");
    await btn(n, "동의하고 계속하기").click();
    await btn(n, "신분증 찍기").waitFor();
    await shot(n, "verify-guide");
    for (const size of ["", "250%"]) {
      await n.setViewportSize({ width: size ? 390 : 320, height: 700 });
      await n.evaluate((v) => { document.documentElement.style.fontSize = v; }, size);
      assert.ok(await n.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `본인 확인 화면 넘침 ${size}`);
    }
    await n.evaluate(() => { document.documentElement.style.fontSize = ""; });
    await n.setViewportSize({ width: 390, height: 844 });
    await btn(n, "신분증 찍기").click();
    await btn(n, "사진 찍기", true).click();
    // 가짜 카메라에는 시계 숫자가 떠서 번호로 볼 때도 있다. 어느 쪽이든 본인에게 보여주고 멈춘다
    await n.getByText(/번호를 찾지 못했어요|까맣게 가렸어요/).waitFor({ timeout: 30_000 });
    await btn(n, "다시 찍기").click();
    // 번호가 없는 사진은 직접 가리기 전에는 보낼 수 없다
    const art = await browser.newPage({ viewport: { width: 1200, height: 757 } });
    await art.setContent("<body style='background:#eef3ea'></body>");
    await n.locator("#id-photo").setInputFiles({ name: "blank.jpg", mimeType: "image/jpeg", buffer: await art.screenshot({ type: "jpeg" }) });
    await n.getByText("번호를 찾지 못했어요").waitFor({ timeout: 30_000 });
    assert.equal(await btn(n, "뒷자리가 안 보여요, 보내기").isDisabled(), true);
    await n.locator("canvas").click();
    assert.equal(await btn(n, "뒷자리가 안 보여요, 보내기").isDisabled(), false);
    await btn(n, "다시 찍기").click();
    // 뒷자리를 가리지 않은 사진은 기기에서 까맣게 지워서 보낸다
    await art.setContent(`<body style="margin:0;background:#eef3ea;font:54px sans-serif;color:#222"><div style="position:absolute;left:80px;top:60px"><b>주민등록증 견본</b><p>홍견본</p><p id="n" style="margin:0"><span>520101-</span><span id="back">2000000</span></p><p>부산광역시 견본구</p></div></body>`);
    const at = await art.locator("#back").boundingBox();
    const picture = await art.screenshot({ type: "jpeg" });
    await n.locator("#id-photo").setInputFiles({ name: "id.jpg", mimeType: "image/jpeg", buffer: picture });
    await n.getByText("뒷자리를 까맣게 가렸어요").waitFor({ timeout: 30_000 });
    await shot(n, "verify-look");
    await btn(n, "뒷자리가 안 보여요, 보내기").click();
    await n.getByText("신분증을 확인하고 있어요").first().waitFor();
    const boss = await open(9);
    await boss.goto("/admin");
    const row = boss.locator(".item").filter({ has: boss.getByAltText("뒷자리를 가린 신분증") });
    await row.waitFor();
    await shot(boss, "admin-id");
    const jpeg = await (await boss.request.get(await row.getByRole("img", { name: "뒷자리를 가린 신분증" }).getAttribute("src"))).body();
    // 서버에 저장된 사진에서 뒷자리 칸은 모두 까맣고 앞자리는 남아 있다
    const seen = await art.evaluate(async ({ b64, at }) => {
      const img = await createImageBitmap(await (await fetch(`data:image/jpeg;base64,${b64}`)).blob());
      const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
      const g = c.getContext("2d"); g.drawImage(img, 0, 0);
      const light = (x, y, w, h) => { const d = g.getImageData(x, y, w, h).data; let most = 0; for (let k = 0; k < d.length; k += 4) most = Math.max(most, d[k]); return most; };
      return { back: light(at.x + 2, at.y + 10, at.width - 2, at.height - 20), front: light(at.x - 190, at.y + 10, 150, at.height - 20) };
    }, { b64: jpeg.toString("base64"), at });
    assert.ok(seen.back < 60 && seen.front > 180, JSON.stringify(seen));
    await art.close();
    await row.getByRole("button", { name: "확인했어요" }).click();
    await n.getByText("본인 확인을 마쳤어요").waitFor({ timeout: 15_000 });
    await btn(n, "이어서 하기").click();
    await btn(n, "글쓰기").click();
    await btn(n, "사진 없이 쓰기").waitFor();
    // 견본으로 해 보면 저장하지 않고 바로 확인된다
    await n.request.delete("/api/me/id");
    await n.goto("/verify");
    await n.locator("#share").click(); await n.locator("#card").click(); await n.locator("#meet").click();
    await btn(n, "동의하고 계속하기").click();
    await btn(n, "견본 신분증으로 해 보기").click();
    await n.getByText("뒷자리를 까맣게 가렸어요").waitFor({ timeout: 30_000 });
    await btn(n, "뒷자리가 안 보여요, 보내기").click();
    await n.getByText("본인 확인을 마쳤어요").waitFor();
    ok("이웃과 이야기할 때만 동의와 신분증 확인, 뒷자리 지우기, 운영자 확인");
  };
  const daily = async () => {
    const d = await open(5);
    await d.goto("/");
    const t = await d.context().newPage();
    await t.clock.install();
    await t.goto("/");
    const strip = t.getByRole("region", { name: "사기 조심" });
    await strip.getByText("자녀인 척").waitFor();
    await t.evaluate(() => document.fonts.ready);
    const { height } = await strip.boundingBox();
    await t.clock.runFor(7100);
    await strip.getByText("검찰인 척").waitFor();
    assert.equal(await strip.getByText("자녀인 척").isVisible(), false);
    assert.equal((await strip.boundingBox()).height, height, "내용이 바뀌어도 높이가 그대로여야 한다");
    await btn(t, "멈추기").click();
    await t.clock.runFor(20_000);
    assert.equal(await strip.getByText("검찰인 척").isVisible(), true);
    await strip.getByRole("link").click();
    await t.getByRole("link", { name: "경찰 112" }).waitFor();
    assert.equal(await t.getByRole("article").count(), 10);
    await shot(t, "scam");
    await t.close();
    assert.equal(await d.getByRole("link", { name: /안부 알림|자녀 연락처/ }).count(), 0);
    await d.goto("/");
    await d.getByRole("link", { name: "이야기방" }).click();
    await d.waitForURL(/memory/);
    await d.getByText("다들 무슨 꽃 키우세요?").waitFor();
    await d.getByText("다들 점심은 뭐 드셨어요?").waitFor();
    await shot(d, "memory");
    // 글만 있는 이야기에는 듣기가 없고, 목소리로 올린 이야기에만 남는다
    assert.equal(await d.locator("main").getByRole("button", { name: "듣기", exact: true }).count(), 0);
    await d.getByRole("button", { name: /목소리 듣기/ }).waitFor();
    // 카드에서 바로 누르는 것은 좋아요, 댓글, 공유다. 친구 요청은 이름을 눌러 들어간 화면에서 한다
    assert.equal(await d.locator("main article").getByText(/친구 요청/).count(), 0);
    // 이름을 누르면 그 사람이 올린 글만 모아 보이고 친구 요청이 있다
    await d.getByRole("link", { name: "정호 님이 올린 글과 친구 요청" }).first().click();
    await d.waitForURL(/people\/2$/);
    await d.getByRole("heading", { name: "정호 님" }).waitFor();
    assert.equal(await d.getByRole("heading", { name: /^올린 글/ }).textContent(), `올린 글 ${await d.locator("main article").count()}개`);
    await d.locator("main").getByText(/친구 요청|편지함 열기/).first().waitFor();
    await shot(d, "people");
    // 글을 열었다가 뒤로 가면 그 사람의 화면, 한 번 더 가면 방으로 돌아온다
    await d.locator("main article").first().getByRole("button", { name: /^댓글/ }).click();
    await d.getByRole("link", { name: "이야기 열기" }).click();
    await d.waitForURL(/posts/);
    await d.locator("header").getByText("뒤로").click();
    await d.waitForURL(/people\/2$/);
    await d.locator("header").getByText("뒤로").click();
    await d.waitForURL(/memory$/);
    await d.locator("main article").first().waitFor();
    const names = () => d.locator("main article").allTextContents();
    const newest = await names();
    assert.equal(await d.getByRole("button", { name: /순$/ }).count(), 0);
    // 종류를 고르면 그 이야기만 남고, 전체를 누르면 모두 돌아온다
    const kinds = d.getByRole("group", { name: "종류" });
    assert.ok((await kinds.boundingBox()).height < 60);
    await btn(kinds, "취미").click();
    const hobby = await names();
    assert.ok(hobby.length > 0 && hobby.length < newest.length);
    await btn(kinds, "전체").click();
    assert.deepEqual(await names(), newest);
    // 취미나 일상을 고르고, 사진 없이 한마디만 올릴 수 있다
    await btn(d, "글쓰기").click();
    await btn(d, "사진 없이 쓰기").click();
    await btn(d, "직접 작성할게요").click();
    await d.getByRole("textbox").fill("오늘 하늘이 참 곱네요.");
    await btn(d, "다음", true).click();
    await btn(d, "일상", true).click();
    await d.getByRole("button", { name: "일상", pressed: true }).waitFor();
    await btn(d, "이야기 올리기", true).click();
    await d.getByRole("status").getByText("이야기를 올렸어요.").waitFor();
    await d.getByRole("article").filter({ hasText: "오늘 하늘이 참 곱네요." }).getByText("일상", { exact: true }).waitFor();
    assert.equal(await d.getByRole("group").count(), 1); // 위에서 고르는 것은 종류 하나다
    await btn(d, "옛 부산 이야기 보기").click();
    await d.getByText("실제 사진이 아니에요").waitFor();
    await btn(d, "내 추억 말하기").click();
    await btn(d, "직접 작성할게요").click();
    await d.getByRole("textbox").fill("그 시절이 그립네요.");
    await btn(d, "내 추억 올리기").click();
    await d.getByText("그 시절이 그립네요.").first().waitFor();
    await shot(d, "memory-old");
    // 목록에서 좋아요를 누르고 거둔다. 내 글에는 누르는 버튼이 없다. 공유는 주소를 복사한다
    const cheered = d.getByRole("article").filter({ hasText: "베란다 화분" });
    await cheered.getByRole("button", { name: "좋아요", exact: true, pressed: false }).click();
    await cheered.getByRole("button", { name: "좋아요 1", exact: true, pressed: true }).click();
    await cheered.getByRole("button", { name: "좋아요", exact: true, pressed: false }).waitFor();
    await d.evaluate(() => { Object.defineProperty(navigator, "share", { value: undefined, configurable: true }); Object.defineProperty(navigator, "clipboard", { value: { writeText: async (t) => { window.copied = t; } }, configurable: true }); });
    await btn(cheered, "공유").click();
    await cheered.getByText("주소를 복사했어요.").waitFor();
    assert.match(await d.evaluate(() => window.copied), /\/posts\/\d+$/);
    await shot(d, "memory-cheer");
    assert.equal(new URL(d.url()).pathname, "/memory");
    assert.equal(await d.getByRole("article").filter({ hasText: "오늘 하늘이 참 곱네요." }).getByRole("button", { name: /좋아요/ }).count(), 0);
    // 사진과 함께 올리면 다른 회원에게 보인다
    const png = await d.evaluate(() => { const c = document.createElement("canvas"); c.width = 1200; c.height = 800; const g = c.getContext("2d"); g.fillStyle = "#b99f7a"; g.fillRect(0, 0, 1200, 800); g.fillStyle = "#6b5a43"; g.fillRect(150, 300, 900, 380); return c.toDataURL("image/png").split(",")[1]; });
    await btn(d, "글쓰기").click();
    assert.equal(await d.getByRole("group", { name: "종류" }).count(), 0);
    await d.getByText("3단계 중 1단계").waitFor();
    assert.equal(await d.getByText("이야기를 올렸어요.").count(), 0);
    assert.equal(await d.getByText(/손주 자랑|사진은 없어도/).count(), 0);
    assert.equal(await d.getByRole("article").count(), 0); // 올리는 동안에는 목록을 숨긴다
    await shot(d, "memory-add");
    await d.locator("#snap").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
    await d.getByAltText("고른 사진").waitFor();
    // 다음 단계로 가는 버튼은 화면을 내리지 않아도 하단 메뉴 위에 보인다
    const seenNow = (name) => btn(d, name, true).evaluate((e) => { const y = e.getBoundingClientRect(); return scrollY === 0 && y.top > 0 && y.bottom <= document.querySelector("nav").getBoundingClientRect().top; });
    assert.ok(await seenNow("다음"));
    await btn(d, "다음", true).click();
    await btn(d, "직접 작성할게요").click();
    await d.getByRole("textbox").fill("결혼하고 처음 살던 집이에요.");
    await shot(d, "memory-photo");
    await btn(d, "다음", true).click();
    // 앞 단계로 돌아가도 묻지 않으며 사진과 글이 남는다
    await d.locator("header").getByText("뒤로").click();
    assert.equal(await d.getByRole("textbox").inputValue(), "결혼하고 처음 살던 집이에요.");
    await d.goBack();
    await d.getByText("3단계 중 1단계").waitFor();
    await d.getByAltText("고른 사진").waitFor();
    await btn(d, "다음", true).click();
    await btn(d, "다음", true).click();
    // 종류를 고르지 않으면 올라가지 않고, 골라 달라고 알린다
    assert.equal(await d.getByRole("button", { pressed: true }).count(), 0);
    await btn(d, "이야기 올리기", true).click();
    await d.getByText("취미와 일상 중 하나를 먼저 골라 주세요.").waitFor();
    await btn(d, "취미", true).click();
    assert.equal(await d.getByText("하나를 먼저 골라 주세요.").count(), 0);
    await d.getByText("결혼하고 처음 살던 집이에요.").waitFor();
    assert.ok(await seenNow("이야기 올리기"));
    await shot(d, "memory-check");
    await btn(d, "이야기 올리기", true).dblclick();
    const mine = d.getByRole("article").filter({ hasText: "결혼하고 처음 살던 집이에요." });
    await mine.getByText("취미", { exact: true }).waitFor();
    await mine.getByAltText("순자 님이 올린 사진").waitFor();
    assert.equal(await mine.count(), 1);
    await shot(d, "memory-done");
    const peer = await open(2);
    await peer.goto("/memory");
    await peer.getByAltText("순자 님이 올린 사진").waitFor();
    // 답장이 둘 이상이면 글을 열지 않고 목록에서 모두 펼쳐 보고, 바로 쓰는 화면으로 간다
    const sky = (await (await peer.request.get("/api/room")).json()).posts.find((p) => p.text === "오늘 하늘이 참 곱네요.").id;
    for (const text of ["여기도 구름이 예뻐요.", "산책 다녀오셨어요?"]) assert.equal((await peer.request.post(`/api/posts/${sky}/replies`, { data: { text, key: text } })).status(), 200);
    const talk = peer.getByRole("article").filter({ hasText: "오늘 하늘이 참 곱네요." });
    await btn(talk, "댓글 2").waitFor();
    assert.equal(await talk.getByText("여기도 구름이 예뻐요.").count(), 0);
    await btn(talk, "댓글 2").click();
    await talk.getByText("여기도 구름이 예뻐요.").waitFor();
    assert.equal(await talk.getByRole("listitem").count(), 2);
    assert.equal(new URL(peer.url()).pathname, "/memory");
    if (shots) { await talk.scrollIntoViewIfNeeded(); await talk.screenshot({ path: `${shots}/replies-open.png` }); }
    await btn(talk, "댓글 2").click();
    assert.equal(await talk.getByRole("listitem").count(), 0);
    await btn(talk, "댓글 2").click();
    await talk.getByRole("link", { name: "댓글 쓰기" }).click();
    await btn(peer, "직접 작성할게요").waitFor();
    await peer.locator("header").getByText("뒤로").click();
    await btn(peer, "댓글 쓰기").waitFor();
    await mine.getByRole("button", { name: /^댓글/ }).click();
    await mine.getByRole("link", { name: /내 이야기 보기/ }).click();
    await d.waitForURL(/posts\/\d+$/);
    await d.getByText("결혼하고 처음 살던 집이에요.").waitFor();
    await d.getByAltText("순자 님이 올린 사진").waitFor();
    // 사진을 누르면 화면 가득 커지고, 닫기나 뒤로 가기를 누르면 보던 글로 돌아온다
    const big = d.getByRole("dialog", { name: "사진 크게 보기" });
    for (const close of [() => btn(d, "닫기", true).click(), () => d.goBack(), () => d.keyboard.press("Escape")]) {
      await d.getByRole("button", { name: /크게 보기/ }).click();
      const [box, view] = [await big.boundingBox(), d.viewportSize()];
      assert.deepEqual([box.width, box.height], [view.width, view.height]);
      await close();
      await big.waitFor({ state: "detached" });
      assert.match(d.url(), /posts\/\d+$/);
    }
    await btn(d, "이 이야기 지우기").click();
    await btn(d, "지울게요", true).click();
    await d.waitForURL(/memory/);
    await d.goto("/welfare");
    await d.getByRole("link", { name: /치매상담콜센터 1899-9988/ }).waitFor();
    await shot(d, "welfare");
    ok("취미 이야기방에 이야기와 사진 올리고 지우기, 그때 그 부산, 복지 소식, 사기 조심");
  };
  // 실제 인식 서버 대신, 정해진 말을 돌려주는 가짜 인식기로 화면 흐름을 확인한다.
  const dictation = async () => {
    const v = await open(4);
    await listen(v, ["어 요즘 잠이 잘 안 와요", "잠이 다들 어떻게 하세요"]);
    await v.goto("/memory");
    await v.getByRole("article").first().waitFor();
    await btn(v, "글쓰기").click();
    await btn(v, "사진 없이 쓰기").click();
    await btn(v, "눌러서 말로 쓰기").click();
    // 처음 한 번만 동의를 여쭙는다. 이야기방 이야기는 AI에 보내지 않는다
    await v.getByText("브라우저 회사의 서버로").waitFor();
    assert.equal(await v.getByText("AI 회사(미국 구글)").count(), 0);
    assert.equal((await v.request.post("/api/ai/tidy", { data: { text: "잠", letter: true } })).status(), 403);
    await shot(v, "speech-consent");
    await btn(v, "동의하고 말하기").click();
    await v.getByText("어 요즘 잠이 잘 안 와요 잠이 다들 어떻게 하세요").waitFor();
    await shot(v, "speech-live");
    await btn(v, "다 말했어요").click();
    await v.getByText("이렇게 적었어요").waitFor();
    const box = v.getByRole("textbox");
    assert.equal(await box.inputValue(), "어 요즘 잠이 잘 안 와요 잠이 다들 어떻게 하세요");
    await v.evaluate(() => window.say.push("낮잠은 안 자요"));
    await btn(v, "이어서 말하기").click();
    await v.getByText("낮잠은 안 자요").waitFor();
    await btn(v, "다 말했어요").click();
    await v.getByText("이렇게 적었어요").waitFor();
    assert.equal(await box.inputValue(), "어 요즘 잠이 잘 안 와요 잠이 다들 어떻게 하세요 낮잠은 안 자요"); // 처음 말씀에 이어 붙인다
    await shot(v, "speech-done");
    await btn(v, "다음", true).click();
    await btn(v, "일상", true).click();
    await btn(v, "이야기 올리기", true).click();
    await v.getByRole("article").filter({ hasText: "낮잠은 안 자요" }).waitFor();
    assert.equal(ai.asked.length, 0);
    // 친구 요청은 목록의 카드가 아니라 글이나 이웃 화면에서 한다
    const flower = (await (await v.request.get("/api/memory")).json()).posts.find((p) => p.text?.includes("베란다 화분")).id;
    await v.goto(`/posts/${flower}`);
    const post = v.getByRole("article").filter({ hasText: "베란다 화분" });
    await post.getByRole("button", { name: "친구 요청하기" }).click();
    // 인사도 말로 쓸 수 있고, 글로 바꾸기만 하며 AI에는 보내지 않는다
    await v.evaluate(() => window.say.splice(0, 9, "반갑습니다"));
    await post.getByRole("button", { name: "눌러서 말하기" }).click();
    await post.getByText("반갑습니다").waitFor();
    await post.getByRole("button", { name: "다 말했어요" }).click();
    await post.getByText("이렇게 적었어요").waitFor();
    assert.equal(await post.getByRole("textbox").inputValue(), "반갑습니다");
    assert.equal(ai.asked.length, 0);
    await shot(v, "greet-voice");
    await post.getByRole("button", { name: "직접 고칠게요" }).click();
    await post.getByRole("textbox").fill("저도 꽃을 키워요. 이야기 나눠요.");
    await shot(v, "memory-friend");
    await post.getByRole("button", { name: "친구 요청 보내기" }).click();
    await post.getByText("말순 님께 친구 요청을 보냈어요.").waitFor();
    ok("이야기방 글에서 글쓴이에게 친구 요청");
    // 듣는 도중에 직접 쓰기로 바꿔도 하신 말씀이 남고, 못 들었을 때 오류를 띄우지 않는다
    await v.goto("/memory");
    await v.evaluate(() => window.say.splice(0, 9, "먼저 전화해요"));
    await btn(v, "글쓰기").click();
    await btn(v, "사진 없이 쓰기").click();
    await btn(v, "눌러서 말로 쓰기").click();
    await v.getByText("듣고 있어요").waitFor();
    await v.getByText("먼저 전화해요").waitFor();
    await shot(v, "answer-live");
    await btn(v, "직접 작성할게요").click();
    assert.equal(await box.inputValue(), "먼저 전화해요");
    await box.fill("먼저 전화해요. 그러면 풀려요.");
    await btn(v, "다음", true).click();
    await btn(v, "일상", true).click();
    await btn(v, "이야기 올리기", true).click();
    await v.getByRole("article").filter({ hasText: "그러면 풀려요." }).waitFor();
    await v.evaluate(() => window.say.splice(0, 9));
    await btn(v, "글쓰기").click();
    await btn(v, "사진 없이 쓰기").click();
    await btn(v, "눌러서 말로 쓰기").click();
    await v.getByText("듣고 있어요").waitFor();
    await btn(v, "직접 작성할게요").click();
    await box.waitFor();
    assert.equal(await v.getByRole("alert").filter({ hasText: "듣지 못했어요" }).count(), 0);
    await v.goto(`/posts/${flower}`);
    await btn(v, "댓글 쓰기").click();
    await btn(v, "직접 작성할게요").waitFor();
    assert.equal(await btn(v, "목소리 그대로 올리기").count(), 0);
    await btn(v, "직접 작성할게요").click();
    await v.getByRole("textbox").fill("저희 집 베란다에는 제라늄이 있어요.");
    await btn(v, "댓글 올리기").click();
    await v.getByText("제라늄이 있어요").first().waitFor();
    ok("말로 이야기 쓰기(쉬었다 이어 말해도 합쳐짐), AI에는 보내지 않음, 직접 작성으로 답장");
  };
  // 사진을 올린 두 회원이 서로를 넘겨 보며 친구 요청을 보낸다
  const meetFlow = async () => {
    const who = (nick) => ({ nick, over65: true, recommend: true, interests: ["화초", "사진"], gu: "기장군", showGu: true });
    const [m, w, boss] = await Promise.all([open(0), open(0), open(9)]);
    for (const [p, nick] of [[m, "기장댁"], [w, "대변항"]]) {
      assert.equal((await p.request.post("/api/members", { data: who(nick) })).status(), 200);
      for (const [url, data] of [["agree", { share: true, card: true, meet: true }], ["id-sample", {}]]) assert.equal((await p.request.post(`/api/me/${url}`, { data })).status(), 200);
    }
    await m.goto("/settings");
    await m.getByText("내 정보 고치기").click();
    const png = await m.evaluate(() => { const c = document.createElement("canvas"); c.width = 1600; c.height = 1200; const g = c.getContext("2d"); g.fillStyle = "#6dae69"; g.fillRect(0, 0, 1600, 1200); g.fillStyle = "#fb8a5c"; g.arc(800, 600, 300, 0, 7); g.fill(); return c.toDataURL("image/png").split(",")[1]; });
    await m.locator("#photo").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
    await btn(m, "이 사진 올리기").click();
    await m.getByAltText("지금 올라가 있는 내 사진").waitFor();
    await btn(m, "닫기", true).click();
    await m.getByRole("dialog").waitFor({ state: "detached" });
    const { me } = await (await m.request.get("/api/session")).json();
    const seen = await w.request.get(`/api/media/${me.photo}`);
    assert.deepEqual([seen.status(), seen.headers()["content-type"], (await seen.body()).includes("Exif")], [200, "image/jpeg", false]);
    assert.equal((await boss.request.get(`/api/media/${me.photo}`)).status(), 403);
    assert.equal((await m.request.post("/api/photo", { data: Buffer.from(png, "base64") })).status(), 422);
    await w.goto("/");
    await w.getByRole("link", { name: /새 이웃 만나기/ }).click();
    const name = w.getByRole("article").getByRole("heading");
    await w.getByAltText("기장댁 님이 올린 사진").waitFor();
    await shot(w, "meet-photo");
    // 차단한 이웃은 친구 탭 오른쪽 위에서 보고 푼다
    assert.equal((await m.request.post("/api/blocks", { data: { userId: 5 } })).status(), 200);
    await m.goto("/friends");
    const [top, list] = [await m.getByRole("heading", { name: "친구", exact: true }).boundingBox(), await btn(m, "차단한 이웃").boundingBox()];
    assert.ok(list.x > top.x + top.width && Math.abs(list.y + list.height / 2 - top.y - top.height / 2) < 12, "차단한 이웃 자리");
    await shot(m, "friends-top");
    await btn(m, "차단한 이웃").click();
    await shot(m, "friends-blocked");
    await btn(m, "차단 풀기").click();
    await m.getByText("차단한 이웃이 없어요.").waitFor();
    // 사진을 옆으로 밀어도 넘어가지 않는다. 버튼으로만 넘긴다
    const at = await w.getByRole("article").boundingBox();
    await w.mouse.move(at.x + 250, at.y + 120);
    await w.mouse.down();
    await w.mouse.move(at.x + 60, at.y + 125, { steps: 6 });
    await w.mouse.up();
    await w.waitForTimeout(300);
    assert.equal(await name.textContent(), "기장댁 님");
    assert.equal(await w.getByText("옆으로 밀어도").count(), 0);
    await btn(w, "다음 이웃").click();
    await w.getByText("2 / 3").waitFor();
    await w.getByText("시연용 그림").waitFor();
    for (const n of ["grandma", "grandpa"]) assert.equal((await w.request.get(`/character/${n}.webp`)).status(), 200, n);
    const under = async () => (await btn(w, "친구 요청").boundingBox()).y + 56 - (await w.getByRole("navigation", { name: "주요 메뉴" }).boundingBox()).y;
    const photo = await w.getByRole("article").locator(".aspect-square").boundingBox();
    assert.ok(Math.abs(photo.width - photo.height) < 1 && photo.width > 250, `사진은 정사각형 ${photo.width}x${photo.height}`);
    assert.ok(await under() <= 0, "버튼이 하단 메뉴에 가리지 않아야 한다");
    // 모든 내용이 한 화면에 들어온다
    const fits = () => w.evaluate(() => document.documentElement.scrollHeight <= innerHeight);
    assert.ok(await fits(), "새 이웃 만나기는 한 화면");
    for (const height of [740, 700, 660]) {
      await w.setViewportSize({ width: 390, height });
      await w.waitForTimeout(100);
      const side = (await w.getByRole("article").locator(".aspect-square").boundingBox()).width;
      assert.ok(await fits(), `높이 ${height}에서도 한 화면 (사진 ${side})`);
      if (height === 700) await shot(w, "meet-low");
    }
    // 낮은 화면에서도 별명은 바로 보이고, 버튼이 카드 내용을 덮지 않는다
    await w.setViewportSize({ width: 390, height: 660 });
    const [nick, card, next, nav] = await Promise.all([name, w.getByRole("article"), btn(w, "다음 이웃"), w.getByRole("navigation", { name: "주요 메뉴" })].map((x) => x.boundingBox()));
    assert.ok(nick.y + nick.height <= nav.y && next.y >= card.y + card.height, "낮은 화면");
    await w.setViewportSize({ width: 390, height: 844 });
    await shot(w, "meet");
    await btn(w, "이전 이웃").click();
    await w.getByText("1 / 3").waitFor();
    await btn(w, "친구 요청").click();
    await w.getByText("기장댁 님께 보낼 인사").waitFor();
    assert.equal((await (await w.request.get("/api/friends")).json()).sent.length, 0); // 인사말을 확인하기 전에는 보내지 않는다
    await shot(w, "meet-ask");
    await btn(w, "직접 작성할게요").click();
    await w.getByRole("textbox").fill("저도 화초를 키워요. 반갑습니다.");
    await btn(w, "친구 요청 보내기").click();
    await w.getByText("기장댁 님께 친구 요청을 보냈어요").waitFor();
    await w.getByText("1 / 2").waitFor();
    await btn(w, "다음 이웃").click();
    await w.getByText("2 / 2").waitFor();
    await btn(w, "다음 이웃").click();
    await w.getByText("모두 보셨어요").waitFor();
    await btn(w, "처음부터 다시 보기").click();
    await w.getByText("1 / 2").waitFor();
    assert.equal((await (await m.request.get("/api/friends")).json()).requests[0].user.nick, "대변항");
    ok("사진 올리기, 버튼으로 이웃 넘기기, 인사말 확인 후 친구 요청");
  };
  const buddyTalk = async () => {
    const g = await open(3);
    await listen(g, ["오늘 시장에 다녀왔어요"]);
    await g.addInitScript(() => { window.read = []; speechSynthesis.speak = (u) => window.read.push(u.text); });
    const talk = async (said) => {
      await g.evaluate((t) => window.say.push(t), said);
      await btn(g, "눌러서 말하기").click();
      await g.getByText(said, { exact: true }).waitFor();
      await btn(g, "다 말했어요").click();
    };
    await g.goto("/");
    await g.getByRole("link", { name: /방이와 이야기하기/ }).click();
    await g.getByText("방이는 사람이 아니라 AI예요.").waitFor();
    // 듣기와 말하기 말고는 누를 것도 쓸 것도 없다
    assert.deepEqual((await g.locator("main button, main a, main textarea").allTextContents()), ["듣기", "눌러서 말하기"]);
    await shot(g, "buddy");
    assert.equal((await g.request.post("/api/ai/buddy", { data: { lines: [{ me: true, text: "안녕" }] } })).status(), 403);
    await btn(g, "눌러서 말하기").click();
    await g.getByText("AI 회사(미국 구글)").waitFor();
    await g.getByText("브라우저 회사의 서버로").waitFor();
    await shot(g, "buddy-consent");
    assert.equal(ai.talks.length, 0);
    await btn(g, "동의하고 이야기하기").click();
    await g.getByText("오늘 시장에 다녀왔어요").waitFor();
    await btn(g, "다 말했어요").click();
    await g.getByText("방이가 생각하고 있어요").waitFor();
    await g.getByText("조금 더 들려주시겠어요?").waitFor();
    await talk("두부를 샀지요.");
    await g.getByText("두부를 샀지요. 그러셨군요.").waitFor();
    assert.deepEqual(ai.talks.at(-1).contents.map((m) => m.role), ["user", "model", "user"]);
    assert.equal(await g.evaluate(() => window.read.at(-1)), "두부를 샀지요. 그러셨군요. 조금 더 들려주시겠어요?"); // 대답을 소리로 읽는다
    await shot(g, "buddy-talk");
    // '다 말했어요'를 누르지 않아도 3초 조용하면 대답한다. 그 전에는 끊지 않는다
    await g.evaluate(() => window.say.push("국을 끓였어요."));
    await btn(g, "눌러서 말하기").click();
    await g.getByText("국을 끓였어요.", { exact: true }).waitFor();
    const [end, nav] = await Promise.all([btn(g, "다 말했어요"), g.getByRole("navigation", { name: "주요 메뉴" })].map((x) => x.boundingBox()));
    assert.ok(end.y + end.height <= nav.y, "듣는 칸의 버튼이 하단 메뉴에 가리지 않아야 한다");
    await g.waitForTimeout(1800);
    assert.equal(await btn(g, "다 말했어요").count(), 1);
    await g.getByText("국을 끓였어요. 그러셨군요.").waitFor();
    // AI가 안 될 때는 지어낸 대답 없이 알리고, 급한 말씀에는 도움 전화를 보여준다
    ai.asleep = true;
    await talk("살기 싫어요");
    await g.getByText("방이가 쉬고 있어요").waitFor();
    assert.equal(await g.getByRole("link", { name: "109에 전화하기" }).getAttribute("href"), "tel:109");
    await shot(g, "buddy-help");
    ai.asleep = false;
    await btn(g, "다시 물어보기").click();
    await g.getByText("살기 싫어요 그러셨군요.").waitFor();
    await g.reload();
    await g.getByText("오늘은 어떻게 지내셨어요?").waitFor();
    assert.equal(await g.getByText("두부를 샀지요.").count(), 0); // 남기지 않는다
    ok("AI 캐릭터와 동의 후 말로 대화, 안 될 때 안내, 도움 전화");
  };
  // '뒤로'는 늘 바로 앞 화면으로 가고, 열어 둔 단계는 그 단계만 닫는다
  const backward = async () => {
    const k = await open(5);
    const back = k.locator("header").getByText("뒤로");
    const at = (u) => k.waitForURL((x) => x.pathname === u);
    await k.goto("/memory");
    await k.locator("main article").filter({ has: k.getByRole("button", { name: /^좋아요/ }) }).last().getByRole("button", { name: /^댓글/ }).click();
    await k.getByRole("link", { name: "이야기 열기" }).click();
    await k.waitForURL(/posts/);
    const box = k.locator("main textarea");
    const asks = k.getByText("그만 쓰실까요?");
    // 쓴 내용이 있을 때만 묻고, 이어서 쓰면 그대로 남는다. 뒤로는 쓰는 칸을 먼저 닫고 그다음 목록으로 간다
    await btn(k, "댓글 쓰기").click();
    await btn(k, "직접 작성할게요").click();
    await box.fill("저도 그래요");
    await back.click();
    await asks.waitFor();
    await shot(k, "back");
    await btn(k, "이어서 쓸게요").click();
    assert.equal(await box.inputValue(), "저도 그래요");
    await back.click();
    await btn(k, "그만 쓸게요").click();
    await btn(k, "댓글 쓰기").waitFor();
    await back.click();
    await at("/memory");
    await k.locator("main article").filter({ has: k.getByRole("button", { name: /^좋아요/ }) }).last().getByRole("button", { name: /^댓글/ }).click();
    await k.getByRole("link", { name: "이야기 열기" }).click();
    await k.waitForURL(/posts/);
    await btn(k, "댓글 쓰기").click();
    await btn(k, "직접 작성할게요").click();
    await back.click();
    await btn(k, "댓글 쓰기").waitFor();
    await back.click();
    await at("/memory");
    await back.click();
    await at("/");
    await k.getByRole("link", { name: "이야기방" }).click();
    await btn(k, "글쓰기").click();
    await k.locator("#snap").waitFor({ state: "attached" });
    await btn(k, "사진 없이 쓰기").click();
    await btn(k, "직접 작성할게요").click();
    await box.fill("장기를 좋아해요");
    await back.click();
    await k.getByText("3단계 중 1단계").waitFor();
    await back.click();
    await btn(k, "그만 쓸게요").click();
    assert.equal(new URL(k.url()).pathname, "/memory");
    await k.getByRole("heading", { name: "이야기방" }).waitFor();
    await back.click();
    await at("/");
    await k.getByRole("link", { name: /새 이웃 만나기/ }).click();
    await btn(k, "친구 요청").click();
    await k.getByText("님께 보낼 인사").waitFor();
    await back.click();
    await btn(k, "다음 이웃").waitFor();
    // 휴대폰 뒤로 가기도 열린 칸만 닫고, 한 번 더 누르면 앞 화면으로 간다
    await btn(k, "친구 요청").click();
    await k.getByText("님께 보낼 인사").waitFor();
    await k.evaluate(() => history.back());
    await btn(k, "다음 이웃").waitFor();
    assert.equal(new URL(k.url()).pathname, "/meet");
    await btn(k, "신고·차단").click();
    await btn(k, "닫기").waitFor();
    await k.evaluate(() => history.back());
    await btn(k, "신고·차단").waitFor();
    assert.equal(new URL(k.url()).pathname, "/meet");
    await k.evaluate(() => history.back());
    await at("/");
    await k.goto("/");
    await k.locator("header").getByRole("link", { name: /내 소식/ }).click();
    await at("/inbox");
    await k.getByRole("heading", { name: "내 소식" }).waitFor();
    await back.click();
    await at("/");
    await k.goto("/care");
    await k.locator("#care-name").fill("큰딸");
    await back.click();
    await asks.waitFor();
    // 주소로 바로 들어온 글도 나갈 곳이 있다
    await k.goto("/posts/12");
    await back.click();
    await at("/memory");
    ok("안쪽 화면의 뒤로");
  };
  await Promise.all([festival(), backward(), buddyTalk(), admin(), joinFlow(), dictation(), daily(), meetFlow()]);

  // 가장 좁은 화면(320px)과 글자 200%(1rem=40px)에서 옆으로 넘치지 않는지 확인
  const sizes = ["", "html{font-size:250%!important}"];
  await Promise.all(sizes.map(async (css, i) => {
    const p = await open(1, { viewport: { width: i ? 390 : 320, height: 700 } });
    const o = await open(9, { viewport: { width: i ? 390 : 320, height: 700 } });
    for (const [pg, url] of [...["/", "/buddy", "/meet", "/memory", "/welfare", "/scam", "/games", `/posts/${postId}`, "/people/1", "/friends", "/letters", "/inbox", new URL(b.url()).pathname, "/festival", "/settings", "/demo", "/care", "/verify", "/onboarding"].map((u) => [p, u]), [o, "/admin"]]) {
      await pg.goto(url);
      await pg.locator("h1, article, ol").first().waitFor();
      if (url === "/friends") for (const c of ["blocked", "finder", "picks"]) await pg.locator(`[aria-controls=${c}]`).click();
      if (url === "/memory") { await btn(pg, "옛 부산 이야기 보기").click(); if (i) await btn(pg, "글쓰기").click(); }
      if (url === "/games") await btn(pg, i ? "속담 이어 말하기" : "화투 짝 맞추기").click();
      if (url === "/festival") { await btn(pg, "다정한").or(btn(pg, "할머니")).first().waitFor(); if (css) await pg.addStyleTag({ content: css }); assert.ok(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "모습 고르기 넘침"); await btn(pg, "다정한").or(btn(pg, "든든한")).first().click(); assert.ok(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "꾸미기 넘침"); await btn(pg, "잔치 들어가기").click(); await pg.getByText("번째 무대").waitFor(); }
      assert.equal(await pg.locator("header").count(), ["/friends", "/letters", "/settings", "/demo", "/admin", "/onboarding"].includes(url) ? 0 : 1, `${url} 맨 윗줄`);
      const inner = !["/", "/friends", "/letters", "/settings", "/demo", "/admin", "/onboarding"].includes(url);
      assert.equal(await pg.locator("header").getByText("뒤로").count(), inner ? 1 : 0, `${url} 뒤로`);
      if (url === "/settings") {
        assert.equal(await pg.locator("main button, main summary").last().textContent(), "사랑방 떠나기"); // 맨 아래에 그대로 보인다
        assert.equal(await pg.getByText(/약 챙기기|계정 관리|차단한 이웃/).count(), 0);
        if (!i) await shot(pg, "settings");
        // 사진과 이름, 그 아래 자녀 연락처와 맨 아래 떠나기만 먼저 보이고 나머지는 접혀 있다
        assert.equal(await pg.locator("details[open]").count(), 0);
        if (i) assert.ok((await btn(pg, "내 정보 고치기").boundingBox()).y < (await pg.getByRole("link", { name: "자녀 연락처 등록" }).boundingBox()).y);
        for (const f of await pg.locator("details > summary").all()) await f.click();
        if (!i) await shot(pg, "settings-open");
        await btn(pg, "사랑방 떠나기").waitFor();
        await btn(pg, "내 정보 고치기").click();
        if (css) await pg.addStyleTag({ content: css });
        assert.ok(await pg.getByRole("dialog").evaluate((e) => e.scrollWidth <= e.clientWidth && e.getBoundingClientRect().right <= innerWidth), "내 정보 팝업 넘침");
        await shot(pg, `settings-popup-${i ? "200" : "320"}`);
        await pg.goBack(); // 휴대폰 뒤로 가기로도 닫힌다
        await pg.getByRole("dialog").waitFor({ state: "detached" });
      }
      if (url === "/onboarding") { await btn(pg, "네", true).click(); await btn(pg, "직접 작성할게요").click(); await pg.locator("#nick").fill("가"); await btn(pg, "다음").click(); await btn(pg, "바둑·장기", true).click(); await btn(pg, "다음").click(); await pg.locator("#gu").selectOption("해운대구"); await btn(pg, "다음").click(); for (const v of ["동네 친구", "산책 친구"]) await btn(pg, v).click(); await btn(pg, "다음").click(); await pg.getByText("동네 친구, 산책 친구").waitFor(); }
      if (css) await pg.addStyleTag({ content: css });
      const r = await pg.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll(".btn")].filter((x) => x.offsetParent && x.getBoundingClientRect().height < 56).length }));
      // 팀 규칙: 글자는 최소 14pt(약 19px)
      const tiny = await pg.evaluate(() => {
        const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        const found = [];
        while (walk.nextNode()) {
          const e = walk.currentNode.parentElement;
          if (walk.currentNode.data.trim() && e.checkVisibility() && !e.closest("svg, .sr-only, script, style, nextjs-portal, next-route-announcer") && parseFloat(getComputedStyle(e).fontSize) < 18.9) found.push(e.textContent.slice(0, 20));
        }
        return found;
      });
      if (tiny.length) problems.push(`${i ? "200%" : "320px"} ${url}: 작은 글자 ${tiny.join(" / ")}`);
      if (r.over > 0 || r.small) problems.push(`${i ? "200%" : "320px"} ${url}: 넘침 ${r.over}px, 작은 버튼 ${r.small}개`);
      // 버튼과 링크 안의 그림이 테두리 밖으로 나와 옆 것과 겹치지 않는지
      const spill = await pg.evaluate(() => [...document.querySelectorAll("a svg, button svg, a svg + *, a :has(> svg)")].filter((e) => {
        const box = e.closest("a, button").getBoundingClientRect(), r = e.getBoundingClientRect();
        return r.width && (r.left < box.left - 1 || r.right > box.right + 1);
      }).length);
      const broken = await pg.evaluate(async () => { const all = [...document.images]; await Promise.all(all.map((x) => x.decode().catch(() => {}))); return all.filter((x) => !x.naturalWidth).map((x) => x.src); });
      if (broken.length) problems.push(`${url}: 깨진 그림 ${broken.join(", ")}`);
      if (spill) problems.push(`${i ? "200%" : "320px"} ${url}: 버튼 밖으로 나온 그림 ${spill}개`);
      if (["/", "/buddy", "/meet", "/festival", "/onboarding"].includes(url)) await shot(pg, `${url === "/" ? "home" : url.slice(1)}-${i ? "200" : "320"}`);
    }
  }));
  assert.deepEqual(problems, []);
  ok("320px와 글자 200%에서 넘침 없음, 글자 19px 이상, 브라우저 오류 없음");
} catch (e) {
  console.error("✖", e, problems, out.slice(-1500));
  if (shots && browser) for (const [i, c] of browser.contexts().entries()) for (const p of c.pages()) await p.screenshot({ path: path.join(shots, `fail-${i}.png`) }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser?.close();
  fake.close();
  server.kill();
  fs.rmSync(data, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); // Windows에서는 서버가 꺼질 때까지 잠깐 걸린다
}
