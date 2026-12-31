// 화면이 멈추지 않게 따로 돌면서 소리를 글로 바꾼다(components/asr.ts). 소리는 이 기기 밖으로 보내지 않는다.
// 함수의 뜻은 https://github.com/dkaraush/tinyasr 의 include/tinyasr.h에 있다.
let x; // TinyASR
let model = 0;
let session = 0;
let turn = 0; // 지금 듣는 차례. 앞 차례의 글이 섞이지 않게 함께 보낸다

const put = (bytes) => { const p = x.tinyasr_alloc(bytes.byteLength); new Uint8Array(x.memory.buffer).set(new Uint8Array(bytes.buffer ?? bytes, bytes.byteOffset ?? 0, bytes.byteLength), p); return p; };
const read = (p) => { const m = new Uint8Array(x.memory.buffer); return new TextDecoder().decode(m.subarray(p, m.indexOf(0, p))); };
// 실패하면 까닭을 적어 주는 함수를 부른다
const make = (f) => {
  const why = put(new Uint8Array(512));
  const made = f(why, 512);
  const text = made ? "" : read(why);
  x.tinyasr_dealloc(why, 512);
  if (!made) throw new Error(text || "TinyASR을 시작하지 못했다");
  return made;
};
const unzip = async (buf) => {
  const [a, b] = new Uint8Array(buf, 0, 2);
  return a === 0x1f && b === 0x8b ? new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer() : buf;
};
const end = () => { if (session) x.tinyasr_session_free(session); session = 0; };

const jobs = {
  async load({ relaxed, plain, ko, vad }) {
    const [asr, ear] = await Promise.all([unzip(ko), unzip(vad)]);
    const code = await WebAssembly.compile(WebAssembly.validate(relaxed) ? relaxed : plain);
    x = (await WebAssembly.instantiate(code, { env: { now: () => performance.now() / 1000 } })).exports;
    const [a, v] = [put(asr), put(ear)];
    model = make((why, n) => x.tinyasr_load(a, asr.byteLength, v, ear.byteLength, why, n));
    x.tinyasr_dealloc(a, asr.byteLength);
    x.tinyasr_dealloc(v, ear.byteLength);
    postMessage({ type: "ready" });
  },
  start({ id }) {
    end();
    turn = id;
    const lang = new TextEncoder().encode("ko\0");
    const l = put(lang);
    session = make((why, n) => x.tinyasr_session_new(model, l, x.tinyasr_clock(), 1, 0, why, n));
    x.tinyasr_dealloc(l, lang.byteLength);
  },
  sound({ id, sound }) {
    if (!session || id !== turn) return;
    const p = put(sound);
    const events = JSON.parse(read(x.tinyasr_session_push(session, p, sound.length)));
    x.tinyasr_dealloc(p, sound.byteLength);
    if (events.length) postMessage({ type: "heard", id, events });
  },
  stop({ id }) {
    if (!session || id !== turn) return;
    postMessage({ type: "done", id, events: JSON.parse(read(x.tinyasr_session_finish(session))) });
    end();
  },
  drop({ id }) { if (id === turn) end(); },
};
onmessage = async ({ data }) => {
  try { await jobs[data.type](data); } catch (e) { postMessage({ type: "broken", why: String(e) }); }
};
