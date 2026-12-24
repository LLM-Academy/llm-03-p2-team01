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
const ai = { asked: [], broken: false, talks: [], asleep: false };
const fake = http.createServer((req, res) => {
  let body = "";
  req.on("data", (d) => (body += d)).on("end", () => {
    const asked = JSON.parse(body);
    if (asked.system.includes("짧은 댓글을 단다")) {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ id: "msg_4", type: "message", role: "assistant", model: "claude-opus-5-6", content: [{ type: "text", text: JSON.stringify({ text: "손주 인사가 뜸해 서운하셨겠어요. 들려주셔서 고마워요." }) }], stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } }));
    }
    if (asked.system.includes("AI 캐릭터")) {
      ai.talks.push(asked);
      res.writeHead(ai.asleep ? 400 : 200, { "Content-Type": "application/json" });
      const said = asked.messages.at(-1).content;
      return setTimeout(() => res.end(JSON.stringify(ai.asleep ? { type: "error", error: { type: "invalid_request_error", message: "x" } } : { id: "msg_2", type: "message", role: "assistant", model: "claude-opus-5-6", content: [{ type: "text", text: JSON.stringify({ text: `${said.slice(0, 20)} 그러셨군요. 조금 더 들려주시겠어요?`, help: "none" }) }], stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } })), 300);
    }
    ai.asked.push(asked);
    res.writeHead(ai.broken ? 400 : 200, { "Content-Type": "application/json" });
    const text = JSON.stringify({ text: ai.asked.length > 1 ? "요즘 잠이 잘 안 와요. 낮잠은 안 자요. 다들 어떻게 하세요?" : "요즘 잠이 잘 안 와요. 다들 어떻게 하세요?" });
    setTimeout(() => res.end(JSON.stringify(ai.broken ? { type: "error", error: { type: "invalid_request_error", message: "x" } } : { id: "msg_1", type: "message", role: "assistant", model: "claude-opus-5-6", content: [{ type: "text", text }], stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } })), 300);
  });
});
await new Promise((r) => fake.listen(0, "127.0.0.1", r));
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-H", "127.0.0.1", "-p", String(PORT)], { env: { ...process.env, SARANGBANG_DATA_DIR: data, ANTHROPIC_API_KEY: "test", ANTHROPIC_AUTH_TOKEN: "", ANTHROPIC_BASE_URL: `http://127.0.0.1:${fake.address().port}` }, stdio: ["ignore", "pipe", "pipe"] });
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
  assert.deepEqual((await a.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link").allTextContents()).map((t) => t.replace(/\d.*/, "")), ["오늘", "친구", "편지함", "설정"]);
  await a.locator("header").getByRole("link", { name: /내 소식/ }).waitFor();
  assert.equal(await a.getByText("시연용").count(), 0);
  const four = a.getByRole("navigation", { name: "오늘의 이야기" }).getByRole("link");
  assert.deepEqual(await four.allTextContents(), ["방이와 이야기하기심심할 때 AI 말동무", "새 이웃 만나기사진 보며 친구 찾기", "고민방", "노래잔치", "자유소통방"]);
  const tabs = await Promise.all((await four.all()).map((t) => t.boundingBox()));
  const top = tabs.shift(); // 맨 위 한 칸은 두 칸 너비
  assert.ok(top.y + top.height < tabs[0].y && top.x === tabs[0].x && Math.abs(top.width - (tabs[1].x + tabs[1].width - tabs[0].x)) < 2, "맨 위는 넓은 한 칸이어야 한다");
  assert.ok(tabs[0].y === tabs[1].y && tabs[2].y === tabs[3].y && tabs[2].y > tabs[0].y && tabs[0].x === tabs[2].x && tabs[1].x === tabs[3].x && tabs.every((t) => Math.abs(t.width - tabs[0].width) < 3), "네 칸이 두 줄 두 칸이어야 한다");
  const welfare = await a.getByRole("link", { name: /오늘의 복지 소식/ }).boundingBox();
  const strip = await a.getByRole("region", { name: "사기 조심" }).boundingBox();
  const menu = await a.getByRole("navigation", { name: "주요 메뉴" }).boundingBox();
  const spare = menu.y - tabs[3].y - tabs[3].height;
  assert.ok(spare >= 0 && spare <= 24 && strip.y >= menu.y, `다섯 칸이 첫 화면을 채워야 한다 (남는 높이 ${spare}px)`);
  assert.ok(tabs[3].y + tabs[3].height < strip.y && strip.y < welfare.y, "탭, 사기 조심, 복지 소식 순서여야 한다");
  // 낮은 화면에서도 다섯 칸이 첫 화면에 모두 보인다
  for (const height of [740, 660]) {
    await a.setViewportSize({ width: 390, height });
    const [end, nav] = await Promise.all([four.last(), a.getByRole("navigation", { name: "주요 메뉴" })].map((x) => x.boundingBox()));
    assert.ok(end.y + end.height <= nav.y, `${height}px 화면에서 다섯 칸이 잘린다`);
    if (shots) await a.screenshot({ path: path.join(shots, `home-${height}.png`) });
  }
  // 좁은 휴대전화에서도 알림이 한 줄에 들어가고 다섯 칸이 모두 보인다
  await a.setViewportSize({ width: 320, height: 700 });
  const [low, bar] = await Promise.all([four.last(), a.getByRole("navigation", { name: "주요 메뉴" })].map((x) => x.boundingBox()));
  assert.ok(low.y + low.height <= bar.y + 1, "320px에서 다섯 칸이 첫 화면에 들어가야 한다");
  await a.setViewportSize({ width: 390, height: 844 });
  await four.filter({ hasText: "노래잔치" }).click();
  await a.waitForURL(/festival/);
  await a.goto("/");
  assert.equal(await a.getByRole("button", { name: /말로 쓰기|직접 작성/ }).count(), 0);
  await four.filter({ hasText: "고민방" }).click();
  await a.waitForURL(/lounge/);
  await a.getByText("고부 사이가 서먹할 때").first().waitFor();
  // 한 화면에 오늘의 고민과 이웃들의 고민이 함께 있고, 쓰는 칸과 이웃들의 생각은 눌러야 열린다
  await a.getByRole("heading", { name: "이웃들의 고민" }).waitFor();
  assert.equal(await a.getByRole("heading", { name: "이웃들의 생각" }).isVisible(), false);
  assert.equal(await btn(a, "말로 쓰기").count(), 0);
  assert.equal(await a.getByRole("navigation", { name: "주요 메뉴" }).locator("[aria-current=page]").textContent(), "오늘");
  await btn(a, "내 생각 말하기").click();
  await btn(a, "목소리 그대로 올리기").click();
  await btn(a, "다 말했어요").waitFor();
  await a.waitForTimeout(1500);
  await btn(a, "다 말했어요").click();
  await btn(a, "내 목소리 듣기").waitFor();
  await btn(a, "내 생각 올리기").dblclick();
  await a.getByRole("link", { name: /내 이야기 보기/ }).first().waitFor();
  await shot(a, "lounge-open");
  await a.reload();
  await btn(a, "이웃들의 생각").click();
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
  await a.getByText("말순 님과 친구가 됐어요.").waitFor();
  assert.equal(new URL(a.url()).pathname, "/friends"); // 수락해도 편지함으로 넘어가지 않는다
  ok("박금자 혼자서 받은 친구 요청 수락");

  await a.goto("/friends");
  const picks = a.getByRole("article").filter({ hasText: "나와 같은 점" });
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
  await listen(v, ["주말에 시장에 같이 가실래요"]);
  await v.goto(box);
  await btn(v, "지난 편지 먼저 보기").click();
  await btn(v, "편지 쓰기").click();
  await btn(v, "눌러서 말로 쓰기").click();
  await btn(v, "동의하고 말하기").click();
  await v.getByText("주말에 시장에 같이 가실래요").waitFor();
  await btn(v, "다 말했어요").click();
  await v.getByText("이렇게 적었어요").waitFor();
  await btn(v, "편지 보내기").click();
  await btn(v, "네, 보낼게요").click();
  await v.getByText("편지가 박금자 님께 도착했어요.").waitFor();
  await v.context().close();
  const r = await open(1);
  await r.addInitScript(() => { window.read = []; speechSynthesis.speak = (u) => { window.read.push(u.text); window.now = u; }; });
  // 새 편지는 편지함 탭의 숫자로 알리고, 목록에서 골라 들어간다
  await r.goto("/");
  await r.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link", { name: /편지함.*2\s*통의 새 편지/ }).click();
  await r.waitForURL(/letters$/);
  const row = r.locator("main").getByRole("link", { name: /정호 님.*새 편지가 왔어요/ });
  await row.waitFor();
  await shot(r, "mailbox");
  await row.click();
  await r.waitForURL(/letters\/\d/);
  // 새 편지가 있으면 대화창보다 큰 봉투가 먼저 나온다
  const seal = r.getByRole("button", { name: "편지를 눌러보세요!" });
  await r.getByText("새 편지가 2통 있어요.").waitFor();
  assert.equal(await seal.count(), 1);
  assert.equal(await r.getByText("주말에 시장에").count() + await r.getByText("저는 어묵 가게요.").count() + await r.getByText("저는 두부가 좋아요.").count(), 0); // 열기 전에는 내용이 없다
  await shot(r, "letter-new");
  // 누르면 편지지가 펼쳐지고 읽어 준다. 끝까지 읽으면 다음 봉투가 나온다
  const sheet = r.getByRole("heading", { name: "정호 님이 보낸 편지" });
  await seal.click();
  await sheet.waitFor();
  await r.waitForFunction(() => window.read.filter((t) => t.includes("저는 어묵 가게요.")).length === 1);
  await shot(r, "letter");
  await r.evaluate(() => window.now.onend());
  await r.getByText("다음 편지를 보여 드릴게요.").waitFor();
  // 마지막 편지까지 읽으면 저절로 대화창으로 돌아와 글로 남는다
  await seal.click();
  await sheet.waitFor();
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
  await shot(r, "letters");
  await seal.click();
  await sheet.waitFor();
  await r.goBack();
  await r.getByText("내일 봬요.").waitFor();
  assert.equal(await seal.count(), 0);
  assert.equal(ai.asked.length, 0); // 편지는 AI에 보내지 않는다
  await r.context().close();
  await a.goto(box);
  await a.getByText("저는 어묵 가게요.").waitFor();
  ok("인사 제안을 고쳐 보내고 수락 후 글과 말로 편지 쓰기, 봉투를 눌러 펼치고 다 읽으면 글로 남기");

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
    await listen(n, ["산책하고 노래 좋아하고 오전이 좋아요", "일흔두 살"]);
    await n.goto("/onboarding");
    await n.locator("#nick").fill("박금자");
    await btn(n, "다음").click();
    await n.getByText("만 65세 이상 어르신을 위한 곳").waitFor();
    await n.locator("#over65").click();
    await shot(n, "onboarding");
    await btn(n, "다음").click();
    // 선택지가 스크롤 없이 한 화면에 모두 보인다
    const fits = async () => assert.ok((await n.evaluate(() => document.documentElement.scrollHeight)) <= 844, "가입 선택지가 한 화면에 들어와야 한다");
    await fits();
    await shot(n, "onboarding-2");
    await btn(n, "말로 고르기").click();
    await n.getByText("브라우저 회사의 서버로").waitFor();
    await btn(n, "동의하고 말하기").click();
    await n.getByText("산책하고 노래 좋아하고").waitFor();
    await n.getByText("일흔두 살").waitFor();
    await shot(n, "onboarding-say");
    await btn(n, "말벗").click(); // 듣는 동안 눌러도 남는다
    await btn(n, "다 말했어요").click();
    await n.getByText("산책, 노래, 오전, 70~74세 골랐어요.").waitFor();
    assert.deepEqual(await n.locator("[aria-pressed=true]").allTextContents(), ["산책", "노래", "말벗", "오전"]);
    assert.equal(await n.locator("#age").inputValue(), "70~74세");
    await fits(); // 말로 고른 뒤에도
    await shot(n, "onboarding-3");
    await btn(n, "오후").click(); // 눌러서 고칠 수 있다
    await btn(n, "다음").click();
    await btn(n, "나이대(70~74세)").click();
    await shot(n, "onboarding-4");
    await btn(n, "사랑방 들어가기").click();
    await n.getByText("보관에 동의하셔야").waitFor();
    await n.locator("#agree").click();
    await btn(n, "사랑방 들어가기").click();
    // 별명이 겹치면 첫 단계로 돌아가 고치고, 고른 답은 남아 있다
    await n.getByText("이미 있는 별명이에요").waitFor();
    await n.locator("#nick").fill("해운대댁");
    for (let k = 0; k < 2; k++) await btn(n, "다음").click();
    await btn(n, "사랑방 들어가기").click();
    await n.getByRole("link", { name: "고민방" }).waitFor();
    const { me } = await (await n.request.get("/api/session")).json();
    assert.deepEqual([me.nick, me.interests, me.relation, me.talkTime, me.age, me.showAge, me.recommend, me.speech], ["해운대댁", ["산책", "노래"], "말벗", "오후", "70~74세", true, false, true]);
    ok("만 65세 이상 확인, 한 화면에서 말로 고르기, 가입");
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
    await d.getByRole("link", { name: "자유소통방" }).click();
    await d.waitForURL(/memory/);
    await d.getByText("다들 무슨 꽃 키우세요?").waitFor();
    await d.getByText("다들 점심은 뭐 드셨어요?").waitFor();
    await shot(d, "memory");
    // 갈래도 사진도 고르지 않고 한마디만 올릴 수 있다
    await btn(d, "내 이야기 올리기").click();
    await btn(d, "직접 작성할게요").click();
    await d.getByRole("textbox").fill("오늘 하늘이 참 곱네요.");
    await btn(d, "이야기 올리기", true).click();
    await d.getByRole("article").filter({ hasText: "오늘 하늘이 참 곱네요." }).waitFor();
    assert.equal(await d.getByRole("group", { name: "골라 보기" }).locator("[aria-pressed=true]").textContent(), "아무 이야기");
    await btn(d, "옛날 사진").click();
    await d.getByText("실제 사진이 아니에요").waitFor();
    assert.equal(await d.getByText("다들 무슨 꽃 키우세요?").count(), 0);
    await btn(d, "내 추억 말하기").click();
    await btn(d, "직접 작성할게요").click();
    await d.getByRole("textbox").fill("그 시절이 그립네요.");
    await btn(d, "내 추억 올리기").click();
    await d.getByText("그 시절이 그립네요.").first().waitFor();
    await shot(d, "memory-old");
    // 사진과 함께 올리면 다른 회원에게 보인다
    const png = await d.evaluate(() => { const c = document.createElement("canvas"); c.width = 1200; c.height = 800; const g = c.getContext("2d"); g.fillStyle = "#b99f7a"; g.fillRect(0, 0, 1200, 800); g.fillStyle = "#6b5a43"; g.fillRect(150, 300, 900, 380); return c.toDataURL("image/png").split(",")[1]; });
    await btn(d, "내 이야기 올리기").click();
    assert.equal(await d.getByRole("group", { name: "어떤 이야기인가요?" }).locator("[aria-pressed=true]").textContent(), "옛날 사진");
    assert.equal(await d.getByRole("article").count(), 0); // 올리는 동안에는 목록을 숨긴다
    await shot(d, "memory-add");
    await d.locator("#snap").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
    await d.getByAltText("고른 사진").waitFor();
    await btn(d, "직접 작성할게요").click();
    await d.getByRole("textbox").fill("결혼하고 처음 살던 집이에요.");
    await shot(d, "memory-photo");
    await btn(d, "이야기 올리기", true).dblclick();
    const mine = d.getByRole("article").filter({ hasText: "결혼하고 처음 살던 집이에요." });
    await mine.getByAltText("순자 님이 올린 사진").waitFor();
    assert.equal(await mine.count(), 1);
    await shot(d, "memory-done");
    const peer = await open(2);
    await peer.goto("/memory");
    await peer.getByAltText("순자 님이 올린 사진").waitFor();
    await mine.getByRole("link", { name: /내 이야기 보기/ }).click();
    await d.getByText("자유소통방 · 옛날 사진").waitFor();
    await d.getByAltText("순자 님이 올린 사진").waitFor();
    await btn(d, "이 이야기 지우기").click();
    await btn(d, "지울게요", true).click();
    await d.waitForURL(/memory/);
    await d.goto("/welfare");
    await d.getByRole("link", { name: /치매상담콜센터 1899-9988/ }).waitFor();
    await shot(d, "welfare");
    ok("약 챙기기, 자유소통방에 이야기와 사진 올리고 지우기, 그때 그 부산, 복지 소식, 사기 조심");
  };
  // 실제 인식 서버 대신, 정해진 말을 돌려주는 가짜 인식기로 화면 흐름을 확인한다.
  const dictation = async () => {
    const v = await open(4);
    await listen(v, ["어 요즘 잠이 잘 안 와요", "잠이 다들 어떻게 하세요"]);
    await v.goto("/lounge");
    await v.getByText("이웃들의 고민").waitFor();
    assert.equal(await v.getByRole("textbox").count(), 0);
    await shot(v, "lounge");
    await btn(v, "내 고민 말하기").click();
    assert.equal(await btn(v, "목소리 그대로 올리기").count(), 0);
    await btn(v, "말로 쓰기").click();
    await v.getByText("브라우저 회사의 서버로").waitFor();
    await v.getByText("AI 회사(미국 앤트로픽)").waitFor();
    assert.equal((await v.request.post("/api/ai/tidy", { data: { text: "잠" } })).status(), 403);
    await shot(v, "speech-consent");
    await btn(v, "동의하고 말하기").click();
    await v.getByText("어 요즘 잠이 잘 안 와요 잠이 다들 어떻게 하세요").waitFor();
    await shot(v, "speech-live");
    await btn(v, "다 말했어요").click();
    await v.getByText("말씀을 정리하고 있어요").waitFor();
    await btn(v, "직접 고칠게요").waitFor();
    const box = v.getByRole("textbox");
    assert.equal(await box.inputValue(), "요즘 잠이 잘 안 와요. 다들 어떻게 하세요?");
    assert.ok(ai.asked.length === 1 && ai.asked[0].messages[0].content.includes("어 요즘 잠이 잘 안 와요 잠이 다들"));
    await btn(v, "말한 그대로 보기").click();
    assert.equal(await box.inputValue(), "어 요즘 잠이 잘 안 와요 잠이 다들 어떻게 하세요");
    await btn(v, "정리한 글로 보기").click();
    await v.evaluate(() => window.say.push("낮잠은 안 자요"));
    await btn(v, "이어서 말하기").click();
    await v.getByText("낮잠은 안 자요").waitFor();
    await btn(v, "다 말했어요").click();
    await btn(v, "직접 고칠게요").waitFor();
    assert.equal(await box.inputValue(), "요즘 잠이 잘 안 와요. 낮잠은 안 자요. 다들 어떻게 하세요?");
    assert.ok(ai.asked[1].messages[0].content.includes("어떻게 하세요 낮잠은 안 자요")); // 처음 말씀에 이어 붙인다
    await shot(v, "speech-done");
    // 올리는 동안에도 고민방에 녹음 버튼이 나타나지 않는지 응답을 늦춰 확인
    await v.route("**/api/posts", async (r) => { if (r.request().method() === "POST") await new Promise((x) => setTimeout(x, 400)); await r.continue(); });
    await btn(v, "고민 올리기").click();
    await btn(v, "올리고 있어요").waitFor();
    assert.equal(await btn(v, "눌러서 말하기").count(), 0);
    await v.getByRole("link", { name: /내 고민 보기/ }).waitFor();
    const post = v.getByRole("article").filter({ hasText: "무릎이 아파서" });
    await post.getByRole("button", { name: "친구 요청하기" }).click();
    // 인사도 말로 쓸 수 있고, 글로 바꾸기만 하며 AI에는 보내지 않는다
    const sentToAi = ai.asked.length;
    await v.evaluate(() => window.say.push("반갑습니다"));
    await post.getByRole("button", { name: "눌러서 말하기" }).click();
    await post.getByText("반갑습니다").waitFor();
    await post.getByRole("button", { name: "다 말했어요" }).click();
    await post.getByText("이렇게 적었어요").waitFor();
    assert.equal(await post.getByRole("textbox").inputValue(), "반갑습니다");
    assert.equal(ai.asked.length, sentToAi);
    await shot(v, "greet-voice");
    await post.getByRole("button", { name: "직접 고칠게요" }).click();
    await post.getByRole("textbox").fill("저도 무릎이 아파요. 이야기 나눠요.");
    await shot(v, "lounge-friend");
    await post.getByRole("button", { name: "친구 요청 보내기" }).click();
    await post.getByText("말순 님께 친구 요청을 보냈어요.").waitFor();
    ok("고민방 글에서 글쓴이에게 친구 요청");
    // AI가 안 될 때는 말씀하신 그대로 적는다
    ai.broken = true;
    await btn(v, "내 고민 말하기").click();
    await v.evaluate(() => window.say.push("무릎이 시려요"));
    await btn(v, "말로 쓰기").click();
    await v.getByText("무릎이 시려요").waitFor();
    await btn(v, "다 말했어요").click();
    await v.getByText("말씀하신 그대로 적었어요").waitFor();
    assert.equal(await box.inputValue(), "무릎이 시려요");
    ok("말로 쓴 고민을 AI가 정리, 원래 말 보기, 안 되면 그대로 적기");
    await v.goto("/posts/11");
    await btn(v, "직접 작성할게요").waitFor();
    assert.equal(await btn(v, "목소리 그대로 올리기").count(), 0);
    await btn(v, "직접 작성할게요").click();
    await v.getByRole("textbox").fill("저도 무릎 때문에 1층으로 옮겼습니다.");
    await btn(v, "답장 올리기").click();
    await v.getByText("저도 무릎 때문에").first().waitFor();
    ok("말로 고민 쓰기(쉬었다 이어 말해도 합쳐짐), 직접 작성으로 답장");
  };
  // 사진을 올린 두 회원이 서로를 넘겨 보며 친구 요청을 보낸다
  const meetFlow = async () => {
    const who = (nick) => ({ nick, over65: true, agree: true, recommend: true, interests: ["화초", "사진"], age: "80세 이상", showAge: true, gu: "기장군", showGu: true });
    const [m, w, boss] = await Promise.all([open(0), open(0), open(9)]);
    for (const [p, nick] of [[m, "기장댁"], [w, "대변항"]]) assert.equal((await p.request.post("/api/members", { data: who(nick) })).status(), 200);
    await m.goto("/settings");
    const png = await m.evaluate(() => { const c = document.createElement("canvas"); c.width = 1600; c.height = 1200; const g = c.getContext("2d"); g.fillStyle = "#6dae69"; g.fillRect(0, 0, 1600, 1200); g.fillStyle = "#fb8a5c"; g.arc(800, 600, 300, 0, 7); g.fill(); return c.toDataURL("image/png").split(",")[1]; });
    await m.locator("#photo").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
    await btn(m, "이 사진 올리기").click();
    await m.getByAltText("지금 올라가 있는 내 사진").waitFor();
    const { me } = await (await m.request.get("/api/session")).json();
    const seen = await w.request.get(`/api/media/${me.photo}`);
    assert.deepEqual([seen.status(), seen.headers()["content-type"], (await seen.body()).includes("Exif")], [200, "image/jpeg", false]);
    assert.equal((await boss.request.get(`/api/media/${me.photo}`)).status(), 403);
    assert.equal((await m.request.post("/api/photo", { data: Buffer.from(png, "base64") })).status(), 422);
    await w.goto("/");
    await w.getByRole("link", { name: /새 이웃 만나기/ }).click();
    const name = w.getByRole("article").getByRole("heading");
    const drag = async (dx) => {
      const r = await w.getByRole("article").boundingBox();
      await w.mouse.move(r.x + 170, r.y + 120);
      await w.mouse.down();
      await w.mouse.move(r.x + 170 + dx, r.y + 125, { steps: 6 });
      if (dx === 120) await shot(w, "meet-drag");
      await w.mouse.up();
    };
    await w.getByAltText("기장댁 님이 올린 사진").waitFor();
    await shot(w, "meet-photo");
    await drag(-40);
    await w.waitForTimeout(300);
    assert.equal(await name.textContent(), "기장댁 님"); // 살짝 밀면 그대로
    await drag(-150);
    await w.getByText("2 / 3").waitFor();
    await w.getByText("시연용 그림").waitFor();
    const under = async () => (await btn(w, "친구 요청").boundingBox()).y + 56 - (await w.getByRole("navigation", { name: "주요 메뉴" }).boundingBox()).y;
    const photo = await w.getByRole("article").locator(".aspect-square").boundingBox();
    assert.ok(Math.abs(photo.width - photo.height) < 1 && photo.width > 300, `사진은 정사각형 ${photo.width}x${photo.height}`);
    assert.ok(await under() <= 0, "버튼이 하단 메뉴에 가리지 않아야 한다");
    // 낮은 화면에서도 별명은 바로 보이고, 버튼이 카드 내용을 덮지 않는다
    await w.setViewportSize({ width: 390, height: 660 });
    const [nick, card, next, nav] = await Promise.all([name, w.getByRole("article"), btn(w, "다음 이웃"), w.getByRole("navigation", { name: "주요 메뉴" })].map((x) => x.boundingBox()));
    assert.ok(nick.y + nick.height <= nav.y && next.y >= card.y + card.height, "낮은 화면");
    await w.setViewportSize({ width: 390, height: 844 });
    await shot(w, "meet");
    await btn(w, "이전 이웃").click();
    await w.getByText("1 / 3").waitFor();
    await drag(120);
    await w.getByText("기장댁 님께 보낼 인사").waitFor();
    assert.equal((await (await w.request.get("/api/friends")).json()).sent.length, 0); // 밀기만 해서는 보내지 않는다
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
    ok("사진 올리기, 이웃을 밀어서 넘기기, 인사말 확인 후 친구 요청");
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
    // 말하기 말고는 누를 것도 쓸 것도 없다
    assert.deepEqual((await g.locator("main button, main a, main textarea").allTextContents()), ["눌러서 말하기"]);
    await shot(g, "buddy");
    assert.equal((await g.request.post("/api/ai/buddy", { data: { lines: [{ me: true, text: "안녕" }] } })).status(), 403);
    await btn(g, "눌러서 말하기").click();
    await g.getByText("AI 회사(미국 앤트로픽)").waitFor();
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
    assert.deepEqual(ai.talks.at(-1).messages.map((m) => m.role), ["user", "assistant", "user"]);
    assert.equal(await g.evaluate(() => window.read.at(-1)), "두부를 샀지요. 그러셨군요. 조금 더 들려주시겠어요?"); // 대답을 소리로 읽는다
    await shot(g, "buddy-talk");
    // '다 말했어요'를 누르지 않아도 4초 조용하면 대답한다. 그 전에는 끊지 않는다
    await g.evaluate(() => window.say.push("국을 끓였어요."));
    await btn(g, "눌러서 말하기").click();
    await g.getByText("국을 끓였어요.", { exact: true }).waitFor();
    const [end, nav] = await Promise.all([btn(g, "다 말했어요"), g.getByRole("navigation", { name: "주요 메뉴" })].map((x) => x.boundingBox()));
    assert.ok(end.y + end.height <= nav.y, "듣는 칸의 버튼이 하단 메뉴에 가리지 않아야 한다");
    await g.waitForTimeout(2500);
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
    await k.goto("/");
    await k.getByRole("link", { name: "고민방" }).click();
    await at("/lounge");
    await k.getByRole("link", { name: /답하기/ }).last().click();
    await k.waitForURL(/posts/);
    const box = k.locator("main textarea");
    const asks = k.getByText("그만 쓰실까요?");
    // 쓴 내용이 있을 때만 묻고, 이어서 쓰면 그대로 남는다
    await btn(k, "직접 작성할게요").click();
    await box.fill("저도 그래요");
    await back.click();
    await asks.waitFor();
    await shot(k, "back");
    await btn(k, "이어서 쓸게요").click();
    assert.equal(await box.inputValue(), "저도 그래요");
    await back.click();
    await btn(k, "그만 쓸게요").click();
    await at("/lounge");
    await k.getByRole("link", { name: /답하기/ }).last().click();
    await k.waitForURL(/posts/);
    await btn(k, "직접 작성할게요").click();
    await back.click();
    await at("/lounge");
    await back.click();
    await at("/");
    await k.getByRole("link", { name: "자유소통방" }).click();
    await btn(k, "내 이야기 올리기").click();
    await k.locator("#snap").waitFor({ state: "attached" });
    await btn(k, "직접 작성할게요").click();
    await box.fill("장기를 좋아해요");
    await back.click();
    await btn(k, "그만 쓸게요").click();
    assert.equal(new URL(k.url()).pathname, "/memory");
    await k.getByRole("heading", { name: "자유소통방" }).waitFor();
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
    await k.goto("/meds");
    await back.click();
    await at("/settings");
    // 주소로 바로 들어온 글도 나갈 곳이 있다
    await k.goto("/posts/9");
    await back.click();
    await at("/lounge");
    ok("안쪽 화면의 뒤로");
  };
  // 고민방에 글을 올리면 30분 뒤 방이가 댓글을 달고 내 소식에 알린다
  const comments = async () => {
    const k = await open(3);
    await k.goto("/lounge");
    await btn(k, "내 고민 말하기").click();
    await btn(k, "직접 작성할게요").click();
    await k.getByRole("textbox").fill("손주가 인사를 안 해서 서운해요.");
    await shot(k, "comment-ask");
    await k.locator("#buddy-read").check();
    await btn(k, "고민 올리기").click();
    await k.getByRole("article").filter({ hasText: "손주가 인사를 안 해서" }).getByRole("link", { name: /내 고민 보기/ }).click();
    await k.getByText("30분쯤 뒤에 AI 방이가 댓글을 남겨요").waitFor();
    await k.goto("/demo");
    await btn(k, "30분 지난 것으로 하기").click();
    await k.getByText("댓글이 달렸어요").waitFor();
    await k.goto("/inbox");
    await k.getByText("AI 방이가 남긴 댓글").waitFor();
    await k.getByRole("link", { name: "내 글 보러 가기" }).first().click();
    await k.getByText("사람이 아니라 AI가 썼어요").waitFor();
    await k.getByText("손주 인사가 뜸해 서운하셨겠어요.").waitFor();
    assert.equal(await k.getByText("0개").count(), 0); // 무안하지 않게 0을 세어 보이지 않는다
    await shot(k, "comment");
    await k.goto("/lounge");
    await k.getByText("방이 댓글 1개").waitFor();
    ok("고민방 글에 30분 뒤 방이의 댓글");
  };
  await Promise.all([festival(), backward(), comments(), buddyTalk(), admin(), joinFlow(), dictation(), daily(), meetFlow()]);

  // 가장 좁은 화면(320px)과 글자 200%(1rem=40px)에서 옆으로 넘치지 않는지 확인
  const sizes = ["", "html{font-size:250%!important}"];
  await Promise.all(sizes.map(async (css, i) => {
    const p = await open(1, { viewport: { width: i ? 390 : 320, height: 700 } });
    const o = await open(9, { viewport: { width: i ? 390 : 320, height: 700 } });
    for (const [pg, url] of [...["/", "/buddy", "/meet", "/memory", "/welfare", "/scam", "/meds", "/lounge", `/posts/${postId}`, "/friends", "/letters", "/inbox", new URL(b.url()).pathname, "/festival", "/settings", "/demo", "/care", "/onboarding"].map((u) => [p, u]), [o, "/admin"]]) {
      await pg.goto(url);
      await pg.locator("h1, article, ol").first().waitFor();
      if (url === "/friends") await pg.locator("[aria-controls=finder]").click();
      if (url === "/memory") { await btn(pg, "옛날 사진").click(); if (i) await btn(pg, "내 이야기 올리기").click(); }
      if (url === "/lounge") { await btn(pg, "내 생각 말하기").click(); await btn(pg, "내 고민 말하기").click(); await btn(pg, "이웃들의 생각").click(); }
      assert.equal(await pg.locator("header").count(), ["/friends", "/letters", "/settings", "/demo", "/admin", "/onboarding"].includes(url) ? 0 : 1, `${url} 맨 윗줄`);
      const inner = !["/", "/friends", "/letters", "/settings", "/demo", "/admin", "/onboarding"].includes(url);
      assert.equal(await pg.locator("header").getByText("뒤로").count(), inner ? 1 : 0, `${url} 뒤로`);
      if (["/settings", "/demo", "/admin"].includes(url)) assert.equal(await pg.evaluate(() => document.querySelector("main .page").lastElementChild.getAttribute("aria-label")), "설정 메뉴", `${url} 전환 줄은 맨 아래`);
      if (url === "/settings") {
        assert.equal(await btn(pg, "사랑방 떠나기").isVisible(), false);
        if (!i) await shot(pg, "settings");
        await pg.getByText("계정 관리").click();
        await btn(pg, "사랑방 떠나기").waitFor();
      }
      if (url === "/onboarding") { await pg.locator("#nick").fill("가"); await pg.locator("#over65").click(); await btn(pg, "다음").click(); await btn(pg, "말로 고르기").waitFor(); }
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
      if (["/", "/buddy", "/meet", "/onboarding"].includes(url)) await shot(pg, `${url === "/" ? "home" : url.slice(1)}-${i ? "200" : "320"}`);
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
