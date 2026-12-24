"use client";
import { useEffect, useRef, useState } from "react";

type Result = { isFinal: boolean; 0: { transcript: string } };
type Recognition = {
  lang: string; continuous: boolean; interimResults: boolean; start(): void; stop(): void; abort(): void;
  onresult: ((e: { results: ArrayLike<Result> }) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null;
};
type Maker = new () => Recognition;
const maker = () => {
  const w = window as unknown as { SpeechRecognition?: Maker; webkitSpeechRecognition?: Maker };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};
const LIMIT = 120_000;
const FAIL: Record<string, string> = {
  "not-allowed": "마이크를 쓸 수 없어요. 마이크를 허용하시거나 ‘직접 작성할게요’를 눌러 주세요.",
  "audio-capture": "마이크를 찾지 못했어요. ‘직접 작성할게요’를 눌러 주세요.",
  network: "말씀을 글로 바꾸는 곳에 연결하지 못했어요. 잠시 뒤 다시 눌러 주세요.",
};
const join = (a: string, b: string) => [a.trim(), b.trim()].filter(Boolean).join(" ");

// 말씀하시다 잠시 쉬어도 끊기지 않도록, 직접 마칠 때까지 인식을 다시 이어 간다.
export function useDictation(onText: (text: string) => void, onProblem: (text: string) => void) {
  const [on, setOn] = useState(false);
  const [live, setLive] = useState("");
  const rec = useRef<Recognition | undefined>(undefined);
  const wanted = useRef(false);
  useEffect(() => () => {
    wanted.current = false;
    if (rec.current) rec.current.onend = rec.current.onresult = rec.current.onerror = null;
    rec.current?.abort();
  }, []);

  const start = () => {
    const Make = maker();
    if (!Make) return onProblem("이 브라우저는 말을 글로 바꾸지 못해요. ‘직접 작성할게요’를 눌러 주세요.");
    const until = Date.now() + LIMIT;
    let done = "";
    let quiet = 0;
    let problem = "";
    const r = new Make();
    r.lang = "ko-KR";
    r.continuous = false;
    r.interimResults = true;
    let heard = "";
    r.onresult = (e) => {
      heard = Array.from(e.results, (x) => x[0].transcript).join(" ");
      quiet = 0;
      setLive(join(done, heard));
    };
    r.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      problem = FAIL[e.error] ?? (e.error === "service-not-allowed" ? FAIL["not-allowed"] : FAIL.network);
      wanted.current = false;
    };
    r.onend = () => {
      if (!heard) quiet++;
      done = join(done, heard);
      heard = "";
      if (wanted.current && quiet < 3 && Date.now() < until && done.length < 480) {
        try {
          return r.start();
        } catch {
          problem = FAIL.network;
        }
      }
      wanted.current = false;
      rec.current = undefined;
      setOn(false);
      setLive("");
      if (done) onText(done);
      onProblem(problem || (done ? "" : "말씀을 듣지 못했어요. 다시 눌러 말씀해 주세요."));
    };
    wanted.current = true;
    rec.current = r;
    setLive("");
    try {
      r.start();
      setOn(true);
    } catch {
      wanted.current = false;
      onProblem(FAIL.network);
    }
  };
  const stop = () => {
    wanted.current = false;
    rec.current?.stop();
  };
  return { on, live, start, stop };
}
