"use client";
import { useEffect, useRef } from "react";

// 무대 배경음. 팀원이 직접 만든 곡을 이음매 없이 반복되게 자른 것이다(public/sound/stage.wav).
// <audio>는 반복할 때 틈이 생기고 아이폰에서 크기를 줄일 수 없어 Web Audio로 낸다.
const LOUD = 0.3; // 말소리와 박수보다 작게

// on인 동안 잔잔하게 틀고, 아니면 서서히 줄여 멈춘다. 돌려주는 함수는 누른 순간에 불러야 소리가 열린다.
export function useBgm(on: boolean) {
  const sound = useRef<{ ctx: AudioContext; gain: GainNode } | null>(null);
  const want = useRef(on);
  const apply = useRef(() => {});
  useEffect(() => {
    let rest: ReturnType<typeof setTimeout> | undefined;
    apply.current = () => {
      const s = sound.current;
      if (!s) return;
      clearTimeout(rest);
      const play = want.current && !document.hidden;
      s.gain.gain.setTargetAtTime(play ? LOUD : 0, s.ctx.currentTime, play ? 0.5 : 0.08);
      if (play) s.ctx.resume().catch(() => {});
      else rest = setTimeout(() => { s.ctx.suspend().catch(() => {}); }, 500);
    };
    const seen = () => apply.current(); // 다른 앱으로 가면 멈추고 돌아오면 다시 튼다
    document.addEventListener("visibilitychange", seen);
    return () => {
      clearTimeout(rest);
      document.removeEventListener("visibilitychange", seen);
      sound.current?.ctx.close().catch(() => {});
      sound.current = null;
    };
  }, []);
  useEffect(() => { want.current = on; apply.current(); }, [on]);

  return () => {
    if (sound.current || !("AudioContext" in window)) return;
    const ctx = new AudioContext();
    const gain = new GainNode(ctx, { gain: 0 });
    gain.connect(ctx.destination);
    sound.current = { ctx, gain };
    ctx.resume().catch(() => {});
    // 배경음을 받지 못해도 잔치는 그대로 볼 수 있다
    fetch("/sound/stage.wav").then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).then((buffer) => {
      if (ctx.state === "closed") return;
      const loop = new AudioBufferSourceNode(ctx, { buffer, loop: true });
      loop.connect(gain);
      loop.start();
      apply.current();
    }).catch(() => {});
  };
}
