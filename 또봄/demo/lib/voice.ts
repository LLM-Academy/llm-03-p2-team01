import { createSign } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DATA_DIR } from "./db.ts";

// 글을 소리로 읽는다. Google Cloud Text-to-Speech(Chirp 3: HD)를 여기서만 부른다. 화면 쪽은 components/voice.ts다.
// 서비스 계정 키 파일을 data/google-tts.json에 두거나, 배포에서는 그 내용을 GOOGLE_TTS_CREDENTIALS에 넣는다.
// 키가 없거나 실패하면 null이고, 화면은 기기 음성으로 읽는다. 글은 저장하지 않고 글자 수만 센다.
export const VOICE = "ko-KR-Chirp3-HD-Sulafat";
const SPEED = { normal: 0.9, slow: 0.65 };
// 무료는 한 달 100만 자이고 넘으면 요금이 저절로 나온다(2026-12-31 확인). 넘기 전에 기기 음성으로 바꾼다.
// 달이 바뀌는 시각이 달라도 넘지 않게 최근 31일을 센다. 이 서버의 기록만 세므로 여러 곳에서 같은 키를 쓰면 합쳐 세지 못한다.
export const MONTHLY = 900_000;
const DAY = 86_400_000;
// 보통 1초 안에 오지만 가끔 요청 하나가 6초 넘게 멈춘다(2026-12-31). 이만큼 기다려도 안 오거나 실패하면 한 번 더 부르고 먼저 온 것을 쓴다.
const AGAIN = 2000;
const FILE = path.join(DATA_DIR, "voice.json");
export function spend(n: number, now = Date.now()): boolean {
  let days: Record<string, number> = {};
  try { days = JSON.parse(fs.readFileSync(FILE, "utf8")); } catch (e) {
    // 기록이 깨졌으면 얼마나 썼는지 모르므로 쓰지 않는다. 처음이면 파일이 없다.
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") return false;
  }
  const today = Math.floor(now / DAY);
  days = Object.fromEntries(Object.entries(days).filter(([d]) => Number(d) > today - 31));
  if (Object.values(days).reduce((a, b) => a + b, 0) + n > MONTHLY) return false;
  days[today] = (days[today] ?? 0) + n;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(FILE, JSON.stringify(days));
  } catch { return false; }
  return true;
}

type Account = { client_email: string; private_key: string; token_uri: string };
function account(): Account | null {
  try {
    return JSON.parse(process.env.GOOGLE_TTS_CREDENTIALS || fs.readFileSync(path.join(DATA_DIR, "google-tts.json"), "utf8")) as Account;
  } catch { return null; }
}
let pass: { who: string; token: string; until: number } | undefined;
async function token(a: Account, signal: AbortSignal): Promise<string> {
  if (pass && pass.who === a.client_email && pass.until > Date.now()) return pass.token;
  const now = Math.floor(Date.now() / 1000);
  const b64 = (x: object) => Buffer.from(JSON.stringify(x)).toString("base64url");
  const claim = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({ iss: a.client_email, scope: "https://www.googleapis.com/auth/cloud-platform", aud: a.token_uri, iat: now, exp: now + 3600 })}`;
  const assertion = `${claim}.${createSign("RSA-SHA256").update(claim).sign(a.private_key, "base64url")}`;
  const res = await fetch(a.token_uri, { method: "POST", signal, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }) });
  if (!res.ok) throw new Error(`로그인 ${res.status}`);
  const t = (await res.json()) as { access_token: string; expires_in: number };
  pass = { who: a.client_email, token: t.access_token, until: Date.now() + (t.expires_in - 120) * 1000 };
  return pass.token;
}

// 첫 소리가 빨리 나오게 문장에서 나눈다. 첫 조각은 짧게 한다.
export function pieces(text: string): string[] {
  const out: string[] = [];
  for (const s of text.match(/[^.!?\n]+[.!?\n]*|[.!?\n]+/g) ?? []) {
    const room = out.length < 2 ? 40 : 200;
    if (out.length && out.at(-1)!.length + s.length <= room) out[out.length - 1] += s;
    else for (let i = 0; i < s.length; i += 200) out.push(s.slice(i, i + 200));
  }
  return out.map((s) => s.trim()).filter((s) => /[\p{L}\p{N}]/u.test(s));
}

// 16비트, 24kHz, 한 채널 소리를 조각마다 이어서 흘려보낸다.
export async function cloudVoice(text: string, slow: boolean, signal: AbortSignal): Promise<ReadableStream<Uint8Array> | null> {
  const a = account();
  const parts = pieces(text);
  if (!a || !parts.length) return null;
  const stop = new AbortController();
  const until = AbortSignal.any([signal, stop.signal, AbortSignal.timeout(60_000)]);
  const once = async (part: string, until: AbortSignal): Promise<Uint8Array> => {
    const auth = await token(a, until);
    until.throwIfAborted();
    if (!spend(part.length)) throw new Error("이번 달 무료 글자를 다 썼다");
    const res = await fetch(`${process.env.GOOGLE_TTS_BASE_URL || "https://texttospeech.googleapis.com"}/v1/text:synthesize`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${auth}` },
      signal: until,
      body: JSON.stringify({ input: { text: part }, voice: { languageCode: "ko-KR", name: process.env.GOOGLE_TTS_VOICE || VOICE }, audioConfig: { audioEncoding: "LINEAR16", sampleRateHertz: 24000, speakingRate: slow ? SPEED.slow : SPEED.normal } }),
    });
    if (!res.ok) throw new Error(`음성 ${res.status}`);
    const wav = Buffer.from(((await res.json()) as { audioContent: string }).audioContent, "base64");
    return new Uint8Array(wav.subarray(wav.indexOf("data", 12, "latin1") + 8)); // WAV 머리말을 뺀다
  };
  const read = async (part: string): Promise<Uint8Array> => {
    const cut = new AbortController();
    const signal = AbortSignal.any([until, cut.signal]);
    const first = once(part, signal);
    const again = (async () => {
      let t: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([new Promise((r) => { t = setTimeout(r, AGAIN); }), first.catch(() => {})]);
      clearTimeout(t);
      signal.throwIfAborted();
      return once(part, signal);
    })();
    try { return await Promise.any([first, again]); } finally { cut.abort(); }
  };
  try {
    const first = await read(parts[0]);
    // 다음 조각 하나를 미리 받아 둔다. 듣다가 멈추시면 나머지는 만들지 않는다.
    const ahead = (i: number) => { const p = i < parts.length ? read(parts[i]) : undefined; p?.catch(() => {}); return p; };
    let [i, next] = [1, ahead(1)];
    return new ReadableStream<Uint8Array>({
      start(out) { out.enqueue(first); if (!next) out.close(); },
      async pull(out) {
        const sound = await next!;
        next = ahead(++i);
        out.enqueue(sound);
        if (!next) out.close();
      },
      cancel() { stop.abort(); },
    });
  } catch (e) {
    console.error("음성 실패:", signal.aborted ? "화면이 그만 기다렸다" : e instanceof AggregateError ? e.errors.map((x: Error) => x.message).join(" / ") : e instanceof Error ? e.message : "알 수 없음");
    return null;
  }
}
