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
  await ctx.route("**/api/weather", (r) => r.fulfill({ json: { weather: { now: 7, sky: "맑음" } } }));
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
  await a.getByText("예시 배너").waitFor();
  await shot(a, "home");
  assert.deepEqual((await a.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link").allTextContents()).map((t) => t.replace(/\d.*/, "")), ["오늘", "고민방", "친구", "내 소식", "설정"]);
  assert.equal(await a.getByText("시연용").count(), 0);
  const three = a.getByRole("navigation", { name: "오늘의 이야기" }).getByRole("link");
  assert.deepEqual(await three.allTextContents(), ["오늘의 고민", "노래잔치", "옛날 사진"]);
  const tabs = await Promise.all((await three.all()).map((t) => t.boundingBox()));
  assert.ok(tabs.every((t) => t.y === tabs[0].y && Math.abs(t.width - tabs[0].width) < 3), "세 칸이 한 줄이어야 한다");
  const banner = await a.getByRole("region", { name: "배너" }).boundingBox();
  const welfare = await a.getByRole("link", { name: /오늘의 복지 소식/ }).boundingBox();
  assert.ok(banner.y < tabs[0].y && banner.height < 844 * 0.35, `배너 높이 ${banner.height}px`);
  assert.ok(welfare.y > tabs[0].y && welfare.y - tabs[0].y - tabs[0].height < 60, "탭은 복지 소식 바로 위에 있어야 한다");
  await three.filter({ hasText: "노래잔치" }).click();
  await a.waitForURL(/festival/);
  await a.goto("/");
  assert.equal(await a.getByRole("button", { name: /말로 쓰기|직접 작성/ }).count(), 0);
  await three.filter({ hasText: "오늘의 고민" }).click();
  await a.waitForURL(/today/);
  await a.getByText("고부 사이가 서먹할 때").first().waitFor();
  await btn(a, "목소리 그대로 올리기").click();
  await btn(a, "다 말했어요").waitFor();
  await a.waitForTimeout(1500);
  await btn(a, "다 말했어요").click();
  await btn(a, "내 목소리 듣기").waitFor();
  await btn(a, "내 생각 올리기").dblclick();
  await a.getByRole("link", { name: /내 이야기 보기/ }).first().waitFor();
  await a.reload();
  await a.getByRole("link", { name: /내 이야기 보기/ }).first().waitFor();
  const posts = (await (await a.request.get("/api/today")).json()).posts.filter((p) => p.author.id === 1 && p.prompt === "고부 사이");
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
  await btn(b, "목소리 그대로 올리기").click();
  await b.getByText("마이크를 쓸 수 없어요").waitFor();
  await b.getByRole("textbox").fill("저희도 그래요. 먼저 전화해 보셨어요?");
  await btn(b, "답장 올리기").click();
  await b.getByText("저희도 그래요.").first().waitFor();
  await shot(b, "post");
  ok("마이크를 거절해도 글로 답장");

  await a.goto("/inbox");
  await a.getByText("2,140걸음").waitFor();
  assert.equal(await a.getByText("친구가 되고 싶어 해요").count(), 0);
  await shot(a, "inbox");
  await a.goto("/friends");
  await btn(a, "친구 요청 · 받은 요청 1개").waitFor();
  assert.equal(await a.getByText("말순 님이 친구가 되고 싶어 해요").isVisible(), false);
  await shot(a, "friends-folded");
  await a.locator("[aria-controls=finder]").click();
  await shot(a, "friends-open");
  await btn(a, "친구 할래요").click();
  await a.waitForURL(/chats/);
  await a.getByText("겨울에 자주 끓이는 국").waitFor();
  ok("박금자 혼자서 받은 친구 요청 수락");

  await a.goto("/friends");
  const picks = a.getByRole("article").filter({ hasText: "나와 같은 점" });
  await picks.first().waitFor();
  assert.equal(await picks.count(), 3);
  await shot(a, "friends");
  await picks.filter({ hasText: "정호" }).getByRole("button", { name: "친구 요청하기" }).click();
  await btn(a, "시장에 가시면").click();
  await a.locator("#greeting-2").fill("시장에 가시면 꼭 들르는 가게가 있으세요? 저는 두부 가게요.");
  await shot(a, "greeting");
  await btn(a, "처음이에요").click();
  await btn(a, "친구 요청 보내기").click();
  await picks.nth(1).waitFor();
  await a.locator("[aria-controls=finder]").click();
  await a.getByRole("heading", { name: "보낸 요청" }).waitFor();
  await b.goto("/friends");
  await b.locator("[aria-controls=finder]").click();
  await btn(b, "친구 할래요").click();
  await b.waitForURL(/chats/);
  await btn(b, "직접 작성할게요").click();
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
    await a.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link", { name: "설정" }).click();
    await a.getByRole("link", { name: "자녀 안부 알림" }).click();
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
    // 설정의 시연용 탭에서 운영자로 바꿨다가 돌아올 수 있는지 확인
    await op.goto("/demo");
    await btn(op, "박금자 화면 보기").click();
    await op.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link", { name: "설정" }).click();
    await op.getByRole("link", { name: "시연용" }).click();
    await op.getByRole("heading", { name: "시연용 가상 데이터" }).waitFor();
    await shot(op, "demo-tab");
    await btn(op, "사랑방 운영자 화면 보기").click();
    await op.waitForURL(/admin/);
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
    await n.getByRole("link", { name: "오늘의 고민" }).waitFor();
    assert.equal((await (await n.request.get("/api/session")).json()).me.nick, "해운대댁");
    ok("만 65세 이상 확인 후 가입");
  };
  const daily = async () => {
    const d = await open(5);
    await d.goto("/");
    await d.locator("header").getByRole("img", { name: "지금 부산 날씨 맑음, 7도" }).waitFor();
    const t = await d.context().newPage();
    await t.clock.install();
    await t.goto("/");
    const strip = t.getByRole("region", { name: "사기 조심" });
    await strip.getByText("자녀인 척").waitFor();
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
    assert.equal(await d.getByRole("link", { name: /약 챙기기|안부 알림/ }).count(), 0);
    await d.goto("/settings");
    await d.getByRole("link", { name: "약 챙기기" }).click();
    await btn(d, "아침").click();
    await btn(d, "저녁").click();
    await d.locator("#meds-agree").check();
    await shot(d, "meds");
    await btn(d, "시작하기").click();
    await btn(d, "아침 약").click();
    await d.getByText("에 드셨어요").waitFor();
    await d.goto("/");
    await d.getByRole("link", { name: "옛날 사진" }).click();
    await d.waitForURL(/memory/);
    await d.getByText("실제 사진이 아니에요").waitFor();
    await btn(d, "직접 작성할게요").click();
    await d.getByRole("textbox").fill("그 시절이 그립네요.");
    await btn(d, "내 추억 올리기").click();
    await d.getByText("그 시절이 그립네요.").first().waitFor();
    await shot(d, "memory");
    await d.goto("/welfare");
    await d.getByRole("link", { name: /치매상담콜센터 1899-9988/ }).waitFor();
    await shot(d, "welfare");
    ok("날씨, 약 챙기기, 그때 그 부산, 복지 소식, 사기 조심");
  };
  // 실제 인식 서버 대신, 정해진 말을 돌려주는 가짜 인식기로 화면 흐름을 확인한다.
  const dictation = async () => {
    const v = await open(4);
    await v.addInitScript(() => {
      const lines = ["요즘 잠이 잘 안 와요", "다들 어떻게 하세요"];
      window.SpeechRecognition = window.webkitSpeechRecognition = class {
        start() { const t = lines.shift(); this.t = setTimeout(() => { if (t) this.onresult({ results: [{ isFinal: true, 0: { transcript: t } }] }); this.t = setTimeout(() => this.onend(), t ? 50 : 60_000); }, 50); }
        stop() { clearTimeout(this.t); this.onend(); }
        abort() { clearTimeout(this.t); }
      };
    });
    await v.goto("/lounge");
    await v.getByText("이웃들의 고민").waitFor();
    assert.equal(await v.getByRole("textbox").count(), 0);
    await shot(v, "lounge");
    assert.equal(await btn(v, "목소리 그대로 올리기").count(), 0);
    await btn(v, "말로 쓰기").click();
    await v.getByText("브라우저 회사의 서버로").waitFor();
    await shot(v, "speech-consent");
    await btn(v, "동의하고 말하기").click();
    await v.getByText("요즘 잠이 잘 안 와요 다들 어떻게 하세요").waitFor();
    await shot(v, "speech-live");
    await btn(v, "다 말했어요").click();
    await btn(v, "직접 고칠게요").waitFor();
    await shot(v, "speech-done");
    // 올리는 동안에도 고민방에 녹음 버튼이 나타나지 않는지 응답을 늦춰 확인
    await v.route("**/api/posts", async (r) => { if (r.request().method() === "POST") await new Promise((x) => setTimeout(x, 400)); await r.continue(); });
    await btn(v, "고민 올리기").click();
    await btn(v, "올리고 있어요").waitFor();
    assert.equal(await btn(v, "눌러서 말하기").count(), 0);
    await v.getByRole("link", { name: /내 고민 보기/ }).waitFor();
    const post = v.getByRole("article").filter({ hasText: "무릎이 아파서" });
    await post.getByRole("button", { name: "친구 요청하기" }).click();
    await post.getByRole("textbox").fill("저도 무릎이 아파요. 이야기 나눠요.");
    await shot(v, "lounge-friend");
    await post.getByRole("button", { name: "친구 요청 보내기" }).click();
    await post.getByText("말순 님께 친구 요청을 보냈어요.").waitFor();
    ok("고민방 글에서 글쓴이에게 친구 요청");
    await v.goto("/posts/11");
    await btn(v, "직접 작성할게요").waitFor();
    assert.equal(await btn(v, "목소리 그대로 올리기").count(), 0);
    await btn(v, "직접 작성할게요").click();
    await v.getByRole("textbox").fill("저도 무릎 때문에 1층으로 옮겼습니다.");
    await btn(v, "답장 올리기").click();
    await v.getByText("저도 무릎 때문에").first().waitFor();
    ok("말로 고민 쓰기(쉬었다 이어 말해도 합쳐짐), 직접 작성으로 답장");
  };
  await Promise.all([festival(), admin(), joinFlow(), dictation(), daily()]);

  // 가장 좁은 화면(320px)과 글자 200%(1rem=40px)에서 옆으로 넘치지 않는지 확인
  const sizes = ["", "html{font-size:250%!important}"];
  await Promise.all(sizes.map(async (css, i) => {
    const p = await open(1, { viewport: { width: i ? 390 : 320, height: 700 } });
    const o = await open(9, { viewport: { width: i ? 390 : 320, height: 700 } });
    for (const [pg, url] of [...["/", "/today", "/memory", "/welfare", "/scam", "/meds", "/lounge", `/posts/${postId}`, "/friends", "/inbox", new URL(b.url()).pathname, "/festival", "/settings", "/demo", "/care", "/onboarding"].map((u) => [p, u]), [o, "/admin"]]) {
      await pg.goto(url);
      await pg.locator("h1, article, ol").first().waitFor();
      if (url === "/friends") await pg.locator("[aria-controls=finder]").click();
      assert.equal(await pg.locator("header").count(), ["/lounge", "/friends", "/inbox", "/settings", "/demo", "/admin"].includes(url) ? 0 : 1, `${url} 맨 윗줄`);
      if (["/settings", "/demo", "/admin"].includes(url)) assert.equal(await pg.evaluate(() => document.querySelector("main .page").lastElementChild.getAttribute("aria-label")), "설정 메뉴", `${url} 전환 줄은 맨 아래`);
      if (url === "/settings") {
        assert.equal(await btn(pg, "사랑방 떠나기").isVisible(), false);
        if (!i) await shot(pg, "settings");
        await pg.getByText("계정 관리").click();
        await btn(pg, "사랑방 떠나기").waitFor();
      }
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
      if (url === "/") await shot(pg, i ? "home-200" : "home-320");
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
  server.kill();
  fs.rmSync(data, { recursive: true, force: true });
}
