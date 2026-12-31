// 서버가 만든 구글 음성(lib/voice.ts)으로 글을 읽는다. 받는 대로 바로 이어서 튼다. 부르는 곳은 ui.tsx의 readAloud와 Listen이다.
const RATE = 24000;
const FIRST = 10_000; // 첫 소리를 기다리는 시간. 넘으면 기기 음성으로 읽는다
export type How = { slow?: boolean; personal?: boolean };

let ctx: AudioContext | undefined;
// 아이폰은 누를 때 열어 두어야 나중에 저절로 소리를 낼 수 있다.
export function wakeAudio() {
  if (typeof AudioContext === "undefined") return undefined;
  ctx ??= new AudioContext();
  if (ctx.state !== "running") ctx.resume().catch(() => {});
  return ctx;
}
// '다시 듣기'에서 또 만들지 않게 최근 소리를 이 탭의 메모리에만 둔다. 새로 고치면 사라진다.
const kept = new Map<string, Uint8Array[]>();

// 다 읽으면 end, 읽지 못하면 fail을 한 번 부른다. started는 소리가 나기 시작한 뒤에 끊겼는지다. 돌려준 함수로 멈추면 아무것도 부르지 않는다.
export function speak(text: string, { slow = false, personal = false }: How, end: () => void, fail: (started: boolean) => void): () => void {
  const audio = wakeAudio();
  const stopper = new AbortController();
  const playing = new Set<AudioBufferSourceNode>();
  let [over, started, all] = [false, false, false];
  let at = 0;
  let odd: number | undefined; // 두 바이트가 한 소리라, 조각 끝에 남은 한 바이트는 다음 조각에 붙인다
  const halt = () => { over = true; clearTimeout(late); stopper.abort(); playing.forEach((s) => { s.onended = null; s.stop(); }); playing.clear(); };
  const broke = () => { if (over) return; halt(); fail(started); };
  const late = setTimeout(broke, FIRST);
  const check = () => { if (!over && all && !playing.size) { over = true; end(); } };
  const put = (part: Uint8Array) => {
    const bytes = odd === undefined ? part : Uint8Array.from([odd, ...part]);
    odd = bytes.length % 2 ? bytes[bytes.length - 1] : undefined;
    const n = bytes.length >> 1;
    if (!n) return;
    const view = new DataView(bytes.buffer, bytes.byteOffset);
    const buffer = audio!.createBuffer(1, n, RATE);
    const wave = buffer.getChannelData(0);
    for (let i = 0; i < n; i++) wave[i] = view.getInt16(i * 2, true) / 32768;
    const s = audio!.createBufferSource();
    s.buffer = buffer;
    s.connect(audio!.destination);
    s.onended = () => { playing.delete(s); check(); };
    playing.add(s);
    at = Math.max(at, audio!.currentTime + (started ? 0.02 : 0.15));
    s.start(at);
    at += buffer.duration;
    started = true;
    clearTimeout(late);
  };
  (async () => {
    if (!audio) throw new Error("소리를 낼 수 없다");
    // 브라우저가 소리를 막으면 resume이 끝나지 않는다. 오래 기다리지 않고 기기 음성으로 넘어간다
    await Promise.race([audio.resume(), new Promise((r) => setTimeout(r, 500))]);
    if (over) return;
    if (audio.state !== "running") throw new Error("소리가 막혔다");
    const key = `${slow}|${text}`;
    let parts = kept.get(key);
    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
    if (!parts) {
      const res = await fetch("/api/ai/voice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, slow, personal }), signal: stopper.signal });
      if (res.status !== 200 || !res.body) throw new Error("음성을 받지 못했다");
      reader = res.body.getReader();
    }
    if (over) return;
    if (parts) parts.forEach(put);
    else {
      parts = [];
      for (let r = await reader!.read(); !r.done; r = await reader!.read()) {
        if (over) return;
        parts.push(r.value);
        put(r.value);
      }
      if (!started) throw new Error("빈 소리");
      kept.set(key, parts);
      if (kept.size > 10) kept.delete(kept.keys().next().value!);
    }
    all = true;
    check();
  })().catch(broke);
  return halt;
}
