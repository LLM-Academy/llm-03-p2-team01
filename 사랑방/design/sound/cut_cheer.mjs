// 노래잔치에서 박수를 보낼 때 나는 소리를 실제 녹음에서 잘라 만든다. 결과는 demo/public/sound/cheer.wav에 둔다.
// 원본 clapping_hurray.oga: starlite, 퍼블릭 도메인(PDSounds 38번). https://commons.wikimedia.org/wiki/File:Clapping_hurray_(cropped).oga
// 실행: node cut_cheer.mjs <playwright-core의 index.mjs file:// 주소> <저장할 파일>
import fs from "node:fs";
const { chromium } = await import(process.argv[2]);
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage();
const out = await p.evaluate(async (file) => {
  const RATE = 32000, FROM = 3.35, LONG = 5.2; // 손뼉이 이어지다가 환호가 나오는 곳
  const c = new OfflineAudioContext(1, RATE * LONG, RATE);
  const sound = await c.decodeAudioData(Uint8Array.from(atob(file), (x) => x.charCodeAt(0)).buffer);
  // 가까이서 녹음해 날카로운 높은 소리를 낮추고 손바닥이 맞닿는 소리를 살린다
  const soft = new BiquadFilterNode(c, { type: "highshelf", frequency: 3800, gain: -9 });
  const palm = new BiquadFilterNode(c, { type: "peaking", frequency: 1400, Q: 0.8, gain: 4 });
  const even = new DynamicsCompressorNode(c, { threshold: -20, ratio: 3, attack: 0.002, release: 0.12 });
  const end = new GainNode(c, { gain: 0 });
  end.gain.linearRampToValueAtTime(1, 0.02);
  end.gain.setValueAtTime(1, LONG - 1.1);
  end.gain.linearRampToValueAtTime(0, LONG - 0.02);
  soft.connect(palm).connect(even).connect(end).connect(c.destination);
  // 녹음의 앞부분을 작게 겹쳐 여럿이 치는 것처럼 들리게 한다
  for (const [from, at, loud, speed] of [[FROM, 0, 1, 1], [1.0, 0.12, 0.4, 0.96]]) {
    const s = new AudioBufferSourceNode(c, { buffer: sound, playbackRate: speed }), g = new GainNode(c, { gain: loud });
    s.connect(g).connect(soft);
    s.start(at, from);
  }
  const a = (await c.startRendering()).getChannelData(0), top = a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  return Array.from(a, (v) => Math.round((v / top) * 0.9 * 32767));
}, fs.readFileSync(new URL("clapping_hurray.oga", import.meta.url)).toString("base64"));
await b.close();
const RATE = 32000, size = out.length * 2, wav = Buffer.alloc(44 + size);
wav.write("RIFF", 0); wav.writeUInt32LE(36 + size, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(RATE, 24); wav.writeUInt32LE(RATE * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(size, 40);
out.forEach((v, i) => wav.writeInt16LE(v, 44 + i * 2));
fs.writeFileSync(process.argv[3], wav);
