// 화면 검사가 함께 쓰는 도구. 실제 Chrome과 가짜 마이크, 가짜 AI 서버를 쓰고, 자료는 임시 폴더에 만들고 끝나면 지운다.
import { spawn } from "node:child_process";
import { generateKeyPairSync } from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";

const PORT = 3177;
const URL_ = `http://127.0.0.1:${PORT}`;
const data = fs.mkdtempSync(path.join(os.tmpdir(), "ttobom-"));
export const shots = process.env.SHOTS;
// 진짜 AI를 부르지 않도록 가짜 AI 서버로 보낸다. 요청 내용을 모아 두고, broken이면 오류를 낸다.
export const ai = { asked: [], broken: false, talks: [], asleep: false, letters: [], sorts: [], books: [], voice: false, voices: [], stored: { members: [], book: [] }, state: { version: 0, data: "" }, files: new Map() };
const fake = http.createServer((req, res) => {
  // 가짜 Supabase. 실제 사용자의 자료(lib/state.ts). 버전이 맞을 때만 바꾼다
  if (/^\/rest\/v1\/(state|files)/.test(req.url)) {
    const u = new URL(req.url, "http://x"), q = u.searchParams, json = (s, v) => res.writeHead(s, { "Content-Type": "application/json" }).end(JSON.stringify(v));
    let b = "";
    return req.on("data", (d) => (b += d)).on("end", () => {
      if (u.pathname.endsWith("files")) {
        const name = q.get("name")?.slice(3);
        if (req.method === "POST") { const f = JSON.parse(b); ai.files.set(f.name, f.data); return res.writeHead(201).end(); }
        if (req.method === "DELETE") { ai.files.delete(name); return res.writeHead(204).end(); }
        return json(200, ai.files.has(name) ? [{ data: ai.files.get(name) }] : []);
      }
      if (req.method === "GET") return json(200, [ai.state]);
      if (q.get("version") !== `eq.${ai.state.version}`) return json(200, []);
      ai.state = JSON.parse(b);
      json(200, [{ version: ai.state.version }]);
    });
  }
  // 가짜 Supabase. 가입 정보와 인생 이야기를 ai.stored에 모은다
  if (req.url.startsWith("/rest/v1/")) {
    const u = new URL(req.url, "http://x"), t = u.pathname.split("/").at(-1), col = t === "book" ? "user_id" : "id";
    const mine = (r) => `eq.${r[col]}` === u.searchParams.get(col);
    let b = "";
    return req.on("data", (d) => (b += d)).on("end", () => {
      const all = ai.stored[t];
      if (req.method === "GET") return res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(all.filter(mine)));
      if (req.method === "DELETE") { if (t === "members") ai.stored.book = ai.stored.book.filter((r) => `eq.${r.user_id}` !== u.searchParams.get("id")); ai.stored[t] = all.filter((r) => !mine(r)); return res.writeHead(204).end(); }
      const row = JSON.parse(b);
      ai.stored[t] = [...all.filter((r) => r[col] !== row[col]), row];
      res.writeHead(201).end();
    });
  }
  // 노인 구인정보. 부산에서 접수 중인 공고가 하나 있다
  if (req.url.includes("SenuriService")) {
    res.writeHead(200, { "Content-Type": "application/xml" });
    return res.end("<response><header><resultCode>00</resultCode></header><body><items><item><jobId>K1</jobId><stmId>B</stmId><organYn>N</organYn><deadline>접수중</deadline><frDd>20261201</frDd><toDd>20991231</toDd><workPlcNm>부산 중구</workPlcNm><oranNm>가짜 회사</oranNm><recrtTitle>병원 건물 청소원 모집</recrtTitle><age>60</age></item></items></body></response>");
  }
  // 정부24 혜택
  if (req.method === "GET") {
    const row = req.url.includes("supportConditions") ? { JA0110: 65, JA0111: 120 } : { 서비스명: "가짜 보행기 지원", 서비스목적요약: "어르신께 보행기를 드려요", 지원대상: "만 65세 이상", 소관기관명: "보건복지부", 소관기관유형: "중앙행정기관", 사용자구분: "개인", 서비스분야: "보건·의료", 상세조회URL: "https://plus.gov.kr/test", 전화문의: "보건복지상담센터/129", 신청기한: "상시신청", 수정일시: "20261201000000" };
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ totalCount: 1, data: [{ 서비스ID: "1", ...row }] }));
  }
  let body = "";
  req.on("data", (d) => (body += d)).on("end", () => {
    // 글을 소리로 읽기. voice를 켠 검사에서만 0.2초짜리 소리를 주고, 나머지는 실패시켜 기기 음성으로 읽게 한다
    if (req.url === "/token") { res.writeHead(200, { "Content-Type": "application/json" }); return res.end(JSON.stringify({ access_token: "test", expires_in: 3600 })); }
    const asked = JSON.parse(body);
    if (req.url.includes("text:synthesize")) {
      if (!ai.voice) { res.writeHead(503); return res.end(); }
      ai.voices.push(asked);
      const wav = Buffer.alloc(44 + 9600);
      wav.write("RIFF", 0); wav.write("WAVEfmt ", 8); wav.write("data", 36); wav.writeUInt32LE(9600, 40);
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ audioContent: wav.toString("base64") }));
    }
    const rule = asked.systemInstruction.parts[0].text;
    const send = (status, out, wait = 0) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      setTimeout(() => res.end(JSON.stringify(status === 200 ? { candidates: [{ content: { role: "model", parts: [{ text: JSON.stringify(out) }] }, finishReason: "STOP", index: 0 }] } : { error: { code: status, message: "x" } })), wait);
    };
    // 가입 때 말씀 나누기
    if (rule.includes("분류 이름으로 바꾼다")) {
      ai.sorts.push(asked);
      if (/거시기/.test(asked.contents[0].parts[0].text)) return send(200, { items: [], state: "unclear" });
      if (/성당/.test(asked.contents[0].parts[0].text)) return send(200, { items: [], state: "private" });
      if (/아무나/.test(asked.contents[0].parts[0].text)) return send(200, { items: [], state: "any" });
      return send(200, { items: rule.includes("어떤 것을 좋아하세요") ? ["등산", "노래", "<b>"] : ["말벗", "낚시 친구", "낚시"], state: "found" });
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
    if (rule.includes("받아 적는 도우미") && rule.includes("인생 이야기")) {
      ai.books.push(asked);
      return send(200, { text: "저는 바다를 보면 마음이 놓여요. 어릴 때 영도에 살았어요.", covered: ["소중히 여기는 것"] }, 300);
    }
    // 말동무
    ai.talks.push(asked);
    send(ai.asleep ? 503 : 200, { text: `${asked.contents.at(-1).parts[0].text.slice(0, 20)} 그러셨군요.`, question: "조금 더 들려주시겠어요?", help: "none", story: /어릴 때/.test(asked.contents.at(-1).parts[0].text) }, 300);
  });
});
let server;
let out = "";
export let browser;
export const problems = [];
export const ok = (t) => console.log("✔", t);

export const base = () => ({ site: URL_, supabase: `http://127.0.0.1:${fake.address().port}` });
export async function start(env = {}) {
  await new Promise((r) => fake.listen(0, "127.0.0.1", r));
  // .env.local에 진짜 키가 있어도 검사로 가입한 회원을 진짜 Supabase에 쌓지 않고 가짜 서버로 보낸다.
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-H", "127.0.0.1", "-p", String(PORT)], { env: { ...process.env, TTOBOM_DATA_DIR: data, REQUIRE_ID: "1", SUPABASE_URL: `http://127.0.0.1:${fake.address().port}`, SUPABASE_SECRET_KEY: "test", LETTER_NOW: "1", GEMINI_API_KEY: "test", GEMINI_MODEL: "", GEMINI_BASE_URL: `http://127.0.0.1:${fake.address().port}`, GOOGLE_TTS_CREDENTIALS: JSON.stringify({ client_email: "test", private_key: generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }), token_uri: `http://127.0.0.1:${fake.address().port}/token` }), GOOGLE_TTS_BASE_URL: `http://127.0.0.1:${fake.address().port}`, WELFARE_API_KEY: "test", WELFARE_BASE_URL: `http://127.0.0.1:${fake.address().port}`, ...env }, stdio: ["ignore", "pipe", "pipe"] });
  server.stdout.on("data", (d) => (out += d));
  server.stderr.on("data", (d) => (out += d));
  for (let i = 0; ; i++) {
    if (await fetch(`${URL_}/api/session`).then((r) => r.ok, () => false)) break;
    if (i > 120 || server.exitCode !== null) throw new Error(`서버가 켜지지 않았어요\n${out}`);
    await new Promise((r) => setTimeout(r, 250));
  }
  browser = await chromium.launch({ channel: "chrome", args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required"] });
  // 홈의 사기 조심 팝업이 다른 검사를 가리지 않게 '오늘 하루 보지 않음'을 누른 기기로 한다. 이미 적힌 날짜는 그대로 둔다
  const make = browser.newContext.bind(browser);
  browser.newContext = async (opts) => {
    const ctx = await make(opts);
    await ctx.addInitScript(() => { try { if (!localStorage.getItem("ttobom-scam-closed")) localStorage.setItem("ttobom-scam-closed", new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" })); } catch {} });
    return ctx;
  };
}

export async function stop() {
  await browser?.close();
  fake.close();
  server?.kill();
  fs.rmSync(data, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); // Windows에서는 서버가 꺼질 때까지 잠깐 걸린다
}

// 실패했을 때 서버가 남긴 말과 열려 있던 화면을 보여 준다
export async function report(e) {
  console.error("✖", e, problems, out.slice(-1500));
  if (shots && browser) for (const [i, c] of browser.contexts().entries()) for (const p of c.pages()) await p.screenshot({ path: path.join(shots, `fail-${i}.png`) }).catch(() => {});
}

// first: 앱을 처음 시작한 기기. 아니면 위치를 묻는 첫 화면에 이미 대답한 것으로 한다
export async function open(uid, { first, ...opts } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ["microphone"], baseURL: URL_, ...opts });
  if (uid) await ctx.addCookies([{ name: "ttobom_demo_user", value: String(uid), url: URL_ }]);
  await ctx.route("**/asr/**", (r) => r.fulfill({ status: 404 })); // 기기 안에서 글로 바꾸는 모델은 받지 않고 가짜 인식기를 쓴다
  if (!first) await ctx.addInitScript(() => { try { if (!localStorage.getItem("ttobom-place")) localStorage.setItem("ttobom-place", "no"); } catch {} });
  const page = await ctx.newPage();
  page.setDefaultTimeout(12_000);
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/status of 4\d\d/.test(m.text())) problems.push(m.text()); });
  return page;
}
export const btn = (p, name, exact = false) => p.getByRole("button", { name, exact }).first();
// 홈 앞에 남은 기록이 없다. 이때 휴대폰 뒤로 가기를 누르면 앱이 꺼진다
export const homeOnly = (p) => p.waitForFunction(() => location.pathname === "/" && navigation.currentEntry.index === 0 && document.querySelector("header"));
export const shot = (p, name) => (shots ? p.screenshot({ path: path.join(shots, `${name}.png`), fullPage: true }) : null);
// 정해 둔 말을 차례로 알아듣는 가짜 음성 인식기
export const listen = (p, said) => p.addInitScript((lines) => {
  window.say = lines;
  window.SpeechRecognition = window.webkitSpeechRecognition = class {
    start() { this.onstart?.(); const t = lines.shift(); this.t = setTimeout(() => { if (t) this.onresult({ results: [{ isFinal: true, 0: { transcript: t } }] }); this.t = setTimeout(() => this.onend(), t ? 50 : 60_000); }, 50); }
    stop() { clearTimeout(this.t); this.onend(); }
    abort() { clearTimeout(this.t); }
  };
}, said);
export const denied = async (p) => p.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("no", "NotAllowedError")); });
