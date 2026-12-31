// 말을 이 기기 안에서 글로 바꾼다(TinyASR). 파일은 scripts/asr.mjs가 public/asr에 받아 두고, 휴대전화는 처음 한 번만 약 41MB를 받는다.
// 준비되지 않았거나 쓸 수 없는 기기에서는 speech.ts가 브라우저의 음성 인식을 쓴다.
type Word = { text: string; join?: boolean };
type Heard = { type: "commit" | "replace"; words: Word[] } | { type: "partial"; open: Word[]; tail: Word[] } | { type: "eou" };
type Note = { type: "ready" } | { type: "broken"; why: string } | { type: "heard" | "done"; id: number; events: Heard[] };
// 끝난 까닭. browser는 이 기기에서 듣지 못해 브라우저의 음성 인식으로 바꿔야 한다는 뜻이다
export type Trouble = "" | "not-allowed" | "audio-capture" | "browser";

// 메아리 없애기를 켜면 안드로이드 크롬이 휴대전화를 통화 상태로 바꿔, 음량 버튼이 통화 음량을 조절한다. 봄이가 말할 때는 듣지 않으므로 끈다.
export const MIC = { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true };
const CACHE = "ttobom-asr-c2e03f2";
const FILES = ["tinyasr-relaxed.wasm", "tinyasr.wasm", "ko.tzf.gz", "silero_vad.onnx.gz"].map((f) => `/asr/${f}`);
const SLOW = 4_000; // 말씀이 끝나고 글이 나올 때까지 이보다 오래 걸리는 기기에서는 다음부터 쓰지 않는다(가정)
const STUCK = 12_000;

let state: "none" | "loading" | "ready" | "broken" = "none";
let wanted = false; // 파일이 없으면 받아도 되는지
let worker: Worker | undefined;
let turn = 0;
let onNote: ((n: Note) => void) | undefined;

export const asrReady = () => state === "ready";

function giveUp(why: unknown) {
  console.warn("기기 안에서 글로 바꾸기를 쓸 수 없어 브라우저의 음성 인식을 쓴다.", why);
  state = "broken";
  worker?.terminate();
  worker = undefined;
}

async function load() {
  for (const k of await caches.keys()) if (k.startsWith("ttobom-asr-") && k !== CACHE) await caches.delete(k);
  const box = await caches.open(CACHE);
  const all = () => Promise.all(FILES.map((f) => box.match(f)));
  let got = await all();
  if (got.some((r) => !r)) {
    if (!wanted) return false;
    const fresh = await Promise.all(FILES.map((f) => fetch(f)));
    if (fresh.some((r) => r.status === 404)) { giveUp("서버에 파일이 없다"); return true; }
    if (fresh.some((r) => !r.ok)) throw new Error("파일을 받지 못했다");
    await Promise.all(fresh.map((r, i) => box.put(FILES[i], r)));
    got = await all();
  }
  const [relaxed, plain, ko, vad] = await Promise.all(got.map((r) => r!.arrayBuffer()));
  worker = new Worker("/asr-worker.js");
  worker.onmessage = ({ data }: MessageEvent<Note>) => {
    if (data.type === "ready") state = "ready";
    if (data.type === "broken") giveUp(data.why);
    onNote?.(data);
  };
  worker.onerror = (e) => { giveUp(e.message); onNote?.({ type: "broken", why: e.message }); };
  worker.postMessage({ type: "load", relaxed, plain, ko, vad }, [relaxed, plain, ko, vad]);
  return true;
}

// 미리 준비한다. download가 아니면 전에 받아 둔 것만 쓴다. 준비하고 있거나 끝났으면 true다.
// 이동통신 데이터나 데이터 절약을 쓰는 것을 알 수 있으면 받지 않는다(아이폰은 알려 주지 않는다).
export function prepareAsr(download: boolean) {
  if (state === "broken") return false;
  const net = (navigator as { connection?: { type?: string; saveData?: boolean } }).connection;
  if (download && !net?.saveData && net?.type !== "cellular") wanted = true;
  if (state === "none") {
    state = "loading";
    load().then((on) => { if (!on) state = "none"; }, (e) => { console.warn("기기 안에서 글로 바꾸는 파일을 준비하지 못했다.", e); state = "none"; });
  }
  return state === "ready" || wanted;
}

const line = (words: Word[]) => words.reduce((t, w) => t + (t && !w.join ? " " : "") + w.text, "").replace(/\s+/g, " ").replace(/\s*(\.{3}|…)$/, "").trim();

// 한 번 듣는다. asrReady()일 때, 누른 그 순간에 불러야 아이폰에서 소리를 받을 수 있다.
export function hearHere(on: { open(): void; text(t: string): void; end(why: Trouble): void }) {
  const id = ++turn;
  const ctx = new AudioContext();
  let stream: MediaStream | undefined;
  let opened = false;
  let over = false;
  let stopped = 0;
  let stuck: ReturnType<typeof setTimeout>;
  let kept: Word[] = [];
  let loose: Word[] = []; // 아직 바뀔 수 있는 말
  const close = () => { stream?.getTracks().forEach((t) => t.stop()); if (ctx.state !== "closed") ctx.close(); };
  const finish = (why: Trouble) => {
    if (over) return;
    over = true;
    onNote = undefined;
    clearTimeout(stuck);
    close();
    on.end(stopped && why === "browser" ? "" : why); // 말씀을 마치셨으면 다시 듣지 않는다
  };
  const stop = () => {
    if (over || stopped) return;
    if (!opened) return finish("");
    stopped = performance.now();
    close();
    worker?.postMessage({ type: "stop", id });
    stuck = setTimeout(() => { giveUp("대답이 없다"); finish("browser"); }, STUCK);
  };
  onNote = (n) => {
    if (n.type === "broken") return finish("browser");
    if (n.type === "ready" || n.id !== id) return;
    for (const e of n.events) {
      if (e.type === "commit") { kept = [...kept, ...e.words]; loose = []; }
      if (e.type === "replace") { kept = e.words; loose = []; }
      if (e.type === "partial") loose = [...e.open, ...e.tail];
    }
    on.text(line([...kept, ...loose]));
    if (n.type !== "done") return;
    if (performance.now() - stopped > SLOW) giveUp("이 기기에서는 느리다");
    finish("");
  };
  (async () => {
    // 허락을 묻는 동안에도 소리를 열어 둔다
    const woke = ctx.resume().catch(() => {});
    const added = ctx.audioWorklet.addModule("/asr-mic.js");
    added.catch(() => {});
    stream = await navigator.mediaDevices.getUserMedia({ audio: MIC });
    if (over) return close();
    await added;
    await Promise.race([woke, new Promise((r) => setTimeout(r, 1500))]);
    if (over) return;
    if (ctx.state !== "running") throw new Error("소리를 열지 못했다");
    worker!.postMessage({ type: "start", id });
    const mic = new AudioWorkletNode(ctx, "mic");
    mic.port.onmessage = ({ data }: MessageEvent<Float32Array>) => { if (!stopped && !over) worker?.postMessage({ type: "sound", id, sound: data }, [data.buffer]); };
    ctx.createMediaStreamSource(stream).connect(mic);
    stream.getAudioTracks()[0].onended = stop; // 전화가 오는 등 마이크가 끊기면 거기까지 적는다
    opened = true;
    on.open();
  })().catch((e: Error) => {
    if (over) return;
    if (e.name === "NotAllowedError") return finish("not-allowed");
    if (e.name === "NotFoundError") return finish("audio-capture");
    console.warn("기기 안에서 듣지 못해 브라우저의 음성 인식을 쓴다.", e);
    finish("browser");
  });
  return {
    stop,
    abort: () => { if (over) return; over = true; onNote = undefined; clearTimeout(stuck); close(); worker?.postMessage({ type: "drop", id }); },
  };
}
