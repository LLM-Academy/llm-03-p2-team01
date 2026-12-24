"use client";
import { useEffect, useRef, useState } from "react";
import { MAX_MS } from "@/lib/options";
import { Listen, message, Problem, stopSound } from "./ui";

type Clip = { blob: Blob; url: string; ms: number };
type Payload = { text: string; mediaId: number | null; key: string };
const TYPES = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"];
const clock = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;

// 녹음은 한 번 눌러 시작하고 다시 눌러 마친다. 들어 본 뒤 직접 올려야 게시된다.
export default function Composer({ audience, action, onSend, purpose = "talk", placeholder = "여기에 써 주세요", disabled = false }: {
  audience: string; action: string; onSend: (p: Payload) => Promise<unknown>; purpose?: "talk" | "festival"; placeholder?: string; disabled?: boolean;
}) {
  const max = MAX_MS[purpose];
  const [mode, setMode] = useState<"idle" | "asking" | "recording" | "sending">("idle");
  const [clip, setClip] = useState<Clip>();
  const [text, setText] = useState("");
  const [writing, setWriting] = useState(false);
  const [ms, setMs] = useState(0);
  const [error, setError] = useState("");
  const rec = useRef<MediaRecorder | undefined>(undefined);
  const keep = useRef(true);
  const alive = useRef(true);
  const uploaded = useRef<number | null>(null);
  const key = useRef("");
  const url = clip?.url;

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      keep.current = false;
      if (rec.current?.state === "recording") rec.current.stop();
    };
  }, []);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const start = async () => {
    stopSound();
    setError("");
    if (!navigator.mediaDevices || !("MediaRecorder" in window)) {
      setWriting(true);
      return setError("이 기기에서는 녹음할 수 없어요. 글로 남겨 주세요.");
    }
    setMode("asking");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setMode("idle");
      setWriting(true);
      return setError("마이크를 쓸 수 없어요. 아래에 글로 남기셔도 괜찮아요.");
    }
    const close = () => stream.getTracks().forEach((t) => t.stop());
    if (!alive.current) return close();
    const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t));
    const r = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 64_000 });
    const parts: Blob[] = [];
    const from = performance.now();
    let last = 0;
    const tick = setInterval(() => {
      last = Math.min(performance.now() - from, max);
      setMs(last);
      if (last >= max && r.state === "recording") r.stop();
    }, 200);
    r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    r.onstop = () => {
      clearInterval(tick);
      close();
      if (!alive.current) return;
      setMode("idle");
      if (!keep.current) return;
      const length = Math.min(performance.now() - from, max);
      if (length < 700 || !parts.length) return setError("녹음이 너무 짧아요. 다시 한 번 말씀해 주세요.");
      const blob = new Blob(parts, { type: r.mimeType });
      uploaded.current = null;
      setClip({ blob, url: URL.createObjectURL(blob), ms: length });
    };
    keep.current = true;
    rec.current = r;
    setClip(undefined);
    setMs(0);
    r.start();
    setMode("recording");
  };
  const stop = (save: boolean) => {
    keep.current = save;
    if (rec.current?.state === "recording") rec.current.stop();
  };
  const send = async () => {
    if (mode !== "idle") return;
    stopSound();
    setMode("sending");
    setError("");
    key.current ||= crypto.randomUUID();
    try {
      if (clip && !uploaded.current) {
        const res = await fetch(`/api/media?purpose=${purpose}&ms=${Math.round(clip.ms)}`, { method: "POST", body: clip.blob }).catch(() => null);
        const out = await res?.json().catch(() => null);
        if (!res?.ok) throw new Error(out?.error ?? "목소리를 올리지 못했어요. 녹음은 그대로 있으니 다시 눌러 주세요.");
        uploaded.current = out.id;
      }
      await onSend({ text, mediaId: clip ? uploaded.current : null, key: key.current });
      if (!alive.current) return;
      key.current = "";
      uploaded.current = null;
      setClip(undefined);
      setText("");
      setWriting(false);
    } catch (e) {
      setError(message(e));
    }
    if (alive.current) setMode("idle");
  };

  const ready = !!clip || !!text.trim();
  return (
    <div className="flex flex-col gap-4 rounded-3xl bg-foam p-5">
      {mode === "recording" ? (
        <>
          <p role="status" className="flex items-center justify-center gap-3 text-[1.2rem] font-extrabold text-camellia"><span className="pulse size-4 rounded-full bg-camellia" />녹음하고 있어요</p>
          <p className="text-center text-[2rem] leading-none font-extrabold tabular-nums">{clock(ms)}<span className="text-[1rem] font-semibold text-soft"> / {clock(max)}</span></p>
          <button className="btn main" onClick={() => stop(true)}>다 말했어요</button>
          <button className="btn plain" onClick={() => stop(false)}>취소</button>
        </>
      ) : clip ? (
        <>
          <p className="font-bold">녹음을 마쳤어요. 올리기 전에 들어 보세요.</p>
          <div className="flex flex-wrap gap-3">
            <Listen src={clip.url} label={`내 목소리 듣기 (${Math.max(1, Math.round(clip.ms / 1000))}초)`} />
            <button className="btn line" disabled={mode !== "idle"} onClick={start}>다시 녹음하기</button>
            <button className="btn plain" disabled={mode !== "idle"} onClick={() => setClip(undefined)}>녹음 지우기</button>
          </div>
        </>
      ) : (
        <button className="btn main" disabled={mode !== "idle"} onClick={start}>
          <svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><rect x="9" y="3" width="8" height="13" rx="4" fill="currentColor" /><path d="M5 12a8 8 0 0 0 16 0M13 20v3" /></svg>
          {mode === "asking" ? "마이크를 켜고 있어요…" : `눌러서 말하기 (${max / 1000}초까지)`}
        </button>
      )}
      {mode === "recording" ? null : writing ? (
        <label className="flex flex-col gap-2 font-bold">글로 쓰기
          <textarea className="field font-normal" rows={3} maxLength={500} value={text} placeholder={placeholder} onChange={(e) => { setText(e.target.value); }} />
        </label>
      ) : clip ? null : <button className="btn line" onClick={() => setWriting(true)}>글로 쓰기</button>}
      <Problem text={error} />
      {ready && mode !== "recording" ? (
        <>
          <p className="font-semibold text-soft">{audience}</p>
          <button className="btn main" disabled={mode !== "idle" || disabled} onClick={send}>{mode === "sending" ? "올리고 있어요…" : action}</button>
        </>
      ) : null}
    </div>
  );
}
