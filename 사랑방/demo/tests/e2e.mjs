// 시연 흐름을 실제 Chrome과 가짜 마이크로 확인한다. 자료는 임시 폴더에 만들고 끝나면 지운다.
// 같은 폴더에서 `npm run dev`가 켜져 있으면 먼저 끈다. 화면 사진: SHOTS=폴더 npm run e2e
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";

const PORT = 3177;
const URL_ = `http://127.0.0.1:${PORT}`;
const data = fs.mkdtempSync(path.join(os.tmpdir(), "ongi-"));
const shots = process.env.SHOTS;
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-H", "127.0.0.1", "-p", String(PORT)], { env: { ...process.env, ONGI_DATA_DIR: data }, stdio: ["ignore", "pipe", "pipe"] });
let out = "";
server.stdout.on("data", (d) => (out += d));
server.stderr.on("data", (d) => (out += d));
let browser;
const problems = [];
const ok = (t) => console.log("✔", t);

async function open(uid, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ["microphone"], baseURL: URL_, ...opts });
  if (uid) await ctx.addCookies([{ name: "ongi_demo_user", value: String(uid), url: URL_ }]);
  const page = await ctx.newPage();
  page.setDefaultTimeout(12_000);
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/status of 4\d\d/.test(m.text())) problems.push(m.text()); });
  return page;
}
const btn = (p, name, exact = false) => p.getByRole("button", { name, exact }).first();
const shot = (p, name) => (shots ? p.screenshot({ path: path.join(shots, `${name}.png`), fullPage: true }) : null);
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
  await a.getByText("고부 사이가 서먹할 때").first().waitFor();
  await shot(a, "home");
  await btn(a, "눌러서 말하기").click();
  await btn(a, "다 말했어요").waitFor();
  await a.waitForTimeout(1500);
  await btn(a, "다 말했어요").click();
  await btn(a, "내 목소리 듣기").waitFor();
  await btn(a, "사랑방에 올리기").dblclick();
  await a.getByRole("link", { name: /내 이야기 보기/ }).first().waitFor();
  await a.reload();
  await a.getByRole("link", { name: /내 이야기 보기/ }).first().waitFor();
  const posts = (await (await a.request.get("/api/posts?prompt=1")).json()).posts.filter((p) => p.author.id === 1);
  assert.equal(posts.length, 1);
  const { id: postId, voice } = posts[0];
  const seconds = await b.goto("/").then(() => b.evaluate(async (u) => (await new AudioContext().decodeAudioData(await (await fetch(u)).arrayBuffer())).duration, `/api/media/${voice.id}`));
  assert.ok(seconds > 1, `녹음 길이 ${seconds}`);
  const part = await b.request.get(`/api/media/${voice.id}`, { headers: { Range: "bytes=0-9" } });
  assert.equal(part.status(), 206);
  assert.equal((await part.body()).length, 10);
  ok("녹음, 두 번 눌러도 한 번 게시, 새로고침 후 다른 회원이 재생");

  await denied(b);
  await b.goto(`/posts/${postId}`);
  await btn(b, "눌러서 말하기").click();
  await b.getByText("마이크를 쓸 수 없어요").waitFor();
  await b.getByRole("textbox").fill("저희도 그래요. 먼저 전화해 보셨어요?");
  await btn(b, "답장 올리기").click();
  await b.getByText("저희도 그래요.").first().waitFor();
  await shot(b, "post");
  ok("마이크를 거절해도 글로 답장");

  await a.goto("/friends");
  await a.getByText("정호 님", { exact: true }).waitFor();
  await shot(a, "friends");
  await btn(a, "인사하고 싶어요").click();
  await btn(a, "시장에 가시면").click();
  await a.locator("#greeting").fill("시장에 가시면 꼭 들르는 가게가 있으세요? 저는 두부 가게요.");
  await shot(a, "greeting");
  await btn(a, "처음이에요").click();
  await btn(a, "인사 보내기").click();
  await a.getByText("인사를 보낸 이웃").waitFor();
  await b.goto("/inbox");
  await btn(b, "친구 할래요").click();
  await b.waitForURL(/chats/);
  await btn(b, "글로 쓰기").click();
  await b.getByRole("textbox").fill("저는 어묵 가게요.");
  await btn(b, "보내기", true).click();
  await a.goto(new URL(b.url()).pathname);
  await a.getByText("저는 어묵 가게요.").waitFor();
  await shot(a, "chat");
  ok("인사 제안을 고쳐 보내고 수락 후 대화");

  const festival = async () => {
    await a.goto("/festival");
    await btn(a, "박수 보내기").click();
    await btn(a, "박수 보냈어요").waitFor();
    await shot(a, "festival");
    ok("노래잔치 박수");
    await a.goto("/care");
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
    await a.getByText("영숙 님, 오늘 괜찮으세요?").waitFor();
    await shot(a, "care-ask");
    await a.goto("/care");
    await btn(a, "답 없이 밤 10시로").click();
    await a.getByText("큰딸에게 보낼 문자").waitFor();
    await shot(a, "care-sent");
    ok("3걸음 → 본인 확인 → 답이 없을 때 자녀 문자");
  };
  const admin = async () => {
    await op.goto("/admin");
    await op.getByText("40%").first().waitFor();
    await shot(op, "admin");
    await btn(op, "승인하기").click();
    await op.getByText("검토할 작품이 없어요.").waitFor();
    ok("운영 화면 반복 교류율 40%, 작품 승인");
  };
  const joinFlow = async () => {
    const n = await open(0);
    await n.goto("/onboarding");
    await n.locator("#nick").fill("해운대댁");
    await btn(n, "산책").click();
    await n.locator("#agree").check();
    await btn(n, "사랑방 들어가기").click();
    await n.getByText("만 65세 이상 어르신을 위한 곳").waitFor();
    await n.locator("#over65").check();
    await shot(n, "onboarding");
    await btn(n, "사랑방 들어가기").click();
    await n.getByText("해운대댁 님은 어떠세요?").waitFor();
    ok("만 65세 이상 확인 후 가입");
  };
  await Promise.all([festival(), admin(), joinFlow()]);

  // 가장 좁은 화면(320px)과 글자 200%(1rem=40px)에서 옆으로 넘치지 않는지 확인
  const sizes = ["", "html{font-size:250%!important}"];
  await Promise.all(sizes.map(async (css, i) => {
    const p = await open(1, { viewport: { width: i ? 390 : 320, height: 700 } });
    const o = await open(9, { viewport: { width: i ? 390 : 320, height: 700 } });
    for (const [pg, url] of [...["/", "/lounge", `/posts/${postId}`, "/friends", "/inbox", new URL(b.url()).pathname, "/festival", "/settings", "/care", "/onboarding"].map((u) => [p, u]), [o, "/admin"]]) {
      await pg.goto(url);
      await pg.locator("h1, article, ol").first().waitFor();
      if (css) await pg.addStyleTag({ content: css });
      const r = await pg.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll(".btn")].filter((x) => x.getBoundingClientRect().height < 56).length }));
      if (r.over > 0 || r.small) problems.push(`${i ? "200%" : "320px"} ${url}: 넘침 ${r.over}px, 작은 버튼 ${r.small}개`);
      if (url === "/") await shot(pg, i ? "home-200" : "home-320");
    }
  }));
  assert.deepEqual(problems, []);
  ok("320px와 글자 200%에서 넘침 없음, 브라우저 오류 없음");
} catch (e) {
  console.error("✖", e, problems, out.slice(-1500));
  if (shots && browser) for (const [i, c] of browser.contexts().entries()) for (const p of c.pages()) await p.screenshot({ path: path.join(shots, `fail-${i}.png`) }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser?.close();
  server.kill();
  fs.rmSync(data, { recursive: true, force: true });
}
