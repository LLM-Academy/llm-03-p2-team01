import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ttobom-voice-"));
process.env.TTOBOM_DATA_DIR = dir;
const { cloudVoice, MONTHLY, pieces, spend } = await import("../lib/voice.ts");
after(() => fs.rmSync(dir, { recursive: true, force: true }));

test("글을 빠뜨리지 않고 문장에서 나눈다", () => {
  const text = "금자 씨, 잘 지내셨지요? 어제는 시장에 다녀왔어요. " + "사람이 많더라고요. ".repeat(30) + "가".repeat(450);
  const cut = pieces(text);
  assert.equal(cut.join("").replace(/\s/g, ""), text.replace(/\s/g, ""));
  assert.ok(cut.every((p) => p.length <= 200) && cut[0].length <= 40);
  assert.deepEqual(pieces(" ... "), []);
});

test("조각을 차례로 이어 주고, 실패하거나 무료 글자를 다 쓰면 부르지 않는다", async () => {
  const asked: string[] = [];
  let broken = false;
  let stuck = 0; // 대답하지 않을 요청 수
  const server = http.createServer((req, res) => {
    let body = "";
    req.on("data", (d) => (body += d)).on("end", () => {
      if (req.url === "/token") return res.end(JSON.stringify({ access_token: "t", expires_in: 3600 }));
      if (stuck) { stuck--; return; }
      if (broken) { res.writeHead(500); return res.end(); }
      asked.push(JSON.parse(body).input.text);
      const wav = Buffer.concat([Buffer.alloc(44), Buffer.from([asked.length, 0])]);
      wav.write("data", 36);
      res.end(JSON.stringify({ audioContent: wav.toString("base64") }));
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const say = (t: string) => cloudVoice(t, false, new AbortController().signal);
  try {
    assert.equal(await say("안녕하세요."), null); // 키가 없다
    process.env.GOOGLE_TTS_CREDENTIALS = JSON.stringify({ client_email: "a", private_key: generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }), token_uri: `${url}/token` });
    process.env.GOOGLE_TTS_BASE_URL = url;
    const text = "첫 문장이에요. ".repeat(20);
    const sound = Buffer.from(await new Response(await say(text)).arrayBuffer());
    assert.ok(asked.length > 1);
    assert.deepEqual([...sound], asked.flatMap((_, i) => [i + 1, 0]));
    broken = true;
    assert.equal(await say("안녕하세요."), null);
    broken = false;
    // 요청 하나가 멈춰도 한 번 더 불러 이어 간다
    stuck = 1;
    const from = Date.now();
    assert.ok(await say("안녕하세요."));
    assert.ok(Date.now() - from < 4000);
    const now = Date.now();
    assert.equal(spend(MONTHLY), false);
    assert.equal(spend(MONTHLY - 600), true);
    const n = asked.length;
    assert.equal(await say("가".repeat(150) + ". " + "나".repeat(150) + ". " + "다".repeat(190) + ". " + "라".repeat(190)).then((s) => s && new Response(s).arrayBuffer()).then(() => "끝까지", () => "끊김"), "끊김"); // 도중에 한도에 닿으면 다 읽은 척하지 않는다
    assert.ok(asked.length > n);
    assert.equal(spend(MONTHLY, now + 32 * 86_400_000), true); // 31일이 지나면 다시 쓴다
  } finally { server.closeAllConnections(); server.close(); }
});
