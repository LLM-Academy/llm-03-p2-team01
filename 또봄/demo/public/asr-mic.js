// 마이크 소리를 TinyASR이 듣는 16kHz로 바꿔 0.04초씩 넘긴다(components/asr.ts). 줄이는 방법은 TinyASR 공식 데모를 따랐다.
class Mic extends AudioWorkletProcessor {
  constructor() {
    super();
    this.at = 0;
    this.last = 0; // 앞 묶음의 마지막 소리(그대로)
    this.even = 0; // 앞 묶음의 마지막 소리(고른 것)
    this.out = [];
  }
  process(inputs) {
    const c = inputs[0][0];
    if (!c) return true;
    const step = sampleRate / 16000;
    const n = c.length;
    const x = new Float32Array(n);
    for (let j = 0; j < n; j++) x[j] = step >= 2 ? ((j ? c[j - 1] : this.last) + c[j] + (j + 1 < n ? c[j + 1] : c[j])) / 3 : c[j];
    let t = this.at;
    for (; t < n - 1; t += step) {
      const k = Math.floor(t);
      const a = k < 0 ? this.even : x[k];
      this.out.push(a + (x[k + 1] - a) * (t - k));
    }
    this.at = t - n;
    this.last = c[n - 1];
    this.even = x[n - 1];
    if (this.out.length >= 640) {
      const sound = Float32Array.from(this.out);
      this.out = [];
      this.port.postMessage(sound, [sound.buffer]);
    }
    return true;
  }
}
registerProcessor("mic", Mic);
