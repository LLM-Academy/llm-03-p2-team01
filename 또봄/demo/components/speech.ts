"use client";
import { useEffect, useRef, useState } from "react";
import { asrReady, hearHere, prepareAsr } from "./asr";

type Result = { isFinal: boolean; 0: { transcript: string } };
type Recognition = {
  lang: string; continuous: boolean; interimResults: boolean; start(): void; stop(): void; abort(): void;
  onstart: (() => void) | null; onresult: ((e: { results: ArrayLike<Result> }) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null;
};
type Maker = new () => Recognition;
const maker = () => {
  const w = window as unknown as { SpeechRecognition?: Maker; webkitSpeechRecognition?: Maker };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};
const LIMIT = 120_000;
const QUIET = 20_000; // 기기 안에서 들을 때 아무 말씀이 없으면 마치는 시간. 브라우저의 음성 인식이 세 번 이어서 못 듣는 시간과 비슷하게 맞췄다(가정)
const LONG = 480;
export const NOT_HEARD = "말씀을 듣지 못했어요. 다시 눌러 말씀해 주세요.";
const FAIL: Record<string, string> = {
  "not-allowed": "마이크를 쓸 수 없어요. 마이크를 허용하시거나 ‘직접 작성할게요’를 눌러 주세요.",
  "audio-capture": "마이크를 찾지 못했어요. ‘직접 작성할게요’를 눌러 주세요.",
  network: "말씀을 글로 바꾸는 곳에 연결하지 못했어요. 잠시 뒤 다시 눌러 주세요.",
};
// 글로 쓰는 칸이 없는 화면(AI 캐릭터)에서 쓰는 안내
const VOICE_ONLY: Record<string, string> = {
  "not-allowed": "마이크를 쓸 수 없어요. 휴대전화 설정에서 마이크를 허용해 주세요.",
  "audio-capture": "마이크를 찾지 못했어요. 휴대전화를 확인해 주세요.",
};
const join = (a: string, b: string) => [a.trim(), b.trim()].filter(Boolean).join(" ");

// 말씀하시다 잠시 쉬어도 끊기지 않도록, 직접 마칠 때까지 인식을 다시 이어 간다.
// 기기 안에서 바꾸는 것(asr.ts)이 준비됐으면 그것을 쓰고, 아니면 브라우저의 음성 인식을 쓰면서 다음을 위해 준비한다.
// pause를 주면 말씀하신 뒤 그 시간만큼 조용할 때 저절로 마친다. 다시 말씀하시면 처음부터 다시 센다.
export function useDictation(onText: (text: string) => void, onProblem: (text: string) => void, { typing = true, pause = 0 } = {}) {
  const fail: Record<string, string> = typing ? FAIL : { ...FAIL, ...VOICE_ONLY };
  const [on, setOn] = useState(false);
  const [ready, setReady] = useState(false); // 마이크가 실제로 열렸는지. 허락을 묻는 동안에는 false다.
  const [live, setLive] = useState("");
  const rec = useRef<{ stop(): void; abort(): void } | undefined>(undefined);
  const wanted = useRef(false);
  // 말하는 동안 화면이 바뀌어도, 끝났을 때의 최신 상태로 처리한다.
  const deliver = useRef(onText);
  useEffect(() => { deliver.current = onText; });
  const hush = useRef<ReturnType<typeof setTimeout>>(undefined);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => {
    prepareAsr(false);
    return () => {
      clearTimeout(hush.current);
      timers.current.forEach(clearTimeout);
      wanted.current = false;
      rec.current?.abort();
      rec.current = undefined;
    };
  }, []);

  const stop = () => {
    wanted.current = false;
    rec.current?.stop();
  };
  const finish = (problem: string, done: string) => {
    clearTimeout(hush.current);
    timers.current.forEach(clearTimeout);
    wanted.current = false;
    rec.current = undefined;
    setOn(false);
    setLive("");
    // 받는 쪽이 띄우는 안내가 지워지지 않게 문제를 먼저 알린다.
    onProblem(problem || (done ? "" : NOT_HEARD));
    if (done) deliver.current(done);
  };
  const start = () => {
    if (asrReady()) here(); else byBrowser();
  };
  const here = () => {
    let said = "";
    const bare = (t: string) => t.replace(/[\s.,?!…]/g, "");
    const wait = () => { clearTimeout(timers.current[0]); timers.current[0] = setTimeout(stop, QUIET); };
    timers.current = [];
    setLive("");
    setReady(false);
    setOn(true);
    rec.current = hearHere({
      open: () => { setReady(true); wait(); timers.current[1] = setTimeout(stop, LIMIT); },
      text: (t) => {
        // 문장 부호만 바뀐 것은 새 말씀이 아니다
        const more = bare(t) !== bare(said);
        said = t;
        setLive(t);
        if (!more) return;
        wait();
        clearTimeout(hush.current);
        if (t.length >= LONG) stop();
        else if (pause) hush.current = setTimeout(stop, pause);
      },
      end: (why) => {
        if (why === "browser" && !said) { timers.current.forEach(clearTimeout); return byBrowser(); }
        finish(why === "browser" ? "" : fail[why] ?? "", said);
      },
    });
  };
  const byBrowser = () => {
    const coming = prepareAsr(true);
    const Make = maker();
    if (!Make) {
      setOn(false);
      return onProblem(coming ? "말씀을 글로 바꿀 준비를 하고 있어요. 잠시 뒤 다시 눌러 주세요." : `이 브라우저는 말을 글로 바꾸지 못해요. ${typing ? "‘직접 작성할게요’를 눌러 주세요." : "크롬이나 사파리로 열어 주세요."}`);
    }
    const until = Date.now() + LIMIT;
    let done = "";
    let quiet = 0;
    let problem = "";
    const r = new Make();
    r.lang = "ko-KR";
    r.continuous = false;
    r.interimResults = true;
    let heard = "";
    r.onstart = () => setReady(true);
    r.onresult = (e) => {
      heard = Array.from(e.results, (x) => x[0].transcript).join(" ");
      quiet = 0;
      setLive(join(done, heard));
      clearTimeout(hush.current);
      if (pause && join(done, heard)) hush.current = setTimeout(stop, pause);
    };
    r.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      problem = fail[e.error] ?? (e.error === "service-not-allowed" ? fail["not-allowed"] : fail.network);
      wanted.current = false;
    };
    r.onend = () => {
      if (!heard) quiet++;
      done = join(done, heard);
      heard = "";
      if (wanted.current && quiet < 3 && Date.now() < until && done.length < LONG) {
        try {
          return r.start();
        } catch {
          problem = FAIL.network;
        }
      }
      finish(problem, done);
    };
    wanted.current = true;
    rec.current = { stop: () => r.stop(), abort: () => { r.onstart = r.onend = r.onresult = r.onerror = null; r.abort(); } };
    setLive("");
    setReady(false);
    try {
      r.start();
      setOn(true);
    } catch {
      wanted.current = false;
      setOn(false);
      onProblem(FAIL.network);
    }
  };
  return { on, ready, live, start, stop };
}
