"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { REPORT_REASONS } from "@/lib/options";

export type Person = { id: number; nick: string; admin: boolean };
export type Voice = { id: number; ms: number } | null;
export type Tie = { state: "none" | "sent" | "received" | "friend" | "off"; chat?: number };
export type PostView = { id: number; author: Person; tie: Tie; text: string | null; voice: Voice; at: number; prompt: string; replies: number };

export async function api<T = { ok: boolean }>(method: string, path: string, body?: object): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/${path}`, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new Error("연결이 끊겼어요. 인터넷을 확인하고 다시 눌러 주세요.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "잠시 문제가 생겼어요. 다시 눌러 주세요.");
  return data as T;
}
// 회원을 바꾸면 이전 회원의 화면이 남지 않도록 새로 불러온다. 9번은 운영자다.
export const enterAs = (id: number) => api("POST", "demo/enter", { id }).then(() => location.assign(id === 9 ? "/admin" : "/"));
export const message = (e: unknown) => (e instanceof Error ? e.message : "잠시 문제가 생겼어요.");

export function useApi<T>(path: string, poll = 0) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  const latest = useRef(0);
  const reload = useCallback(() => {
    const n = ++latest.current;
    return api<T>("GET", path).then(
      (d) => { if (n === latest.current) { setData(d); setError(""); } },
      (e) => { if (n === latest.current) setError(message(e)); },
    );
  }, [path]);
  useEffect(() => {
    reload();
    const t = poll ? setInterval(reload, poll) : undefined;
    return () => clearInterval(t);
  }, [reload, poll]);
  return { data, error, reload };
}

// 버튼 동작 하나를 실행하는 동안 다시 눌리지 않게 막고 오류 문구를 보여준다.
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const act = async (fn: () => Promise<unknown>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(message(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return { busy, error, act };
}

export const Problem = ({ text }: { text: string }) => (text ? <p role="alert" className="rounded-xl bg-camellia/10 px-4 py-3 font-semibold text-camellia">{text}</p> : null);
export const Loading = ({ error, reload }: { error: string; reload: () => void }) =>
  error ? <div className="page"><Problem text={error} /><button className="btn line" onClick={reload}>다시 불러오기</button></div> : <p className="page text-soft" role="status">불러오고 있어요…</p>;

const WALLS = ["#2f8f9d", "#e2725b", "#7a5ea8", "#d99a1c", "#4c7fc4", "#c25b84"];
export function House({ who, size = 52 }: { who: Person; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 52 52" aria-hidden="true" className="shrink-0">
      <path d="M7 24 26 8l19 16v22H7z" fill={who.admin ? "#48606a" : WALLS[who.id % WALLS.length]} />
      <path d="M3 25 26 5l23 20" fill="none" stroke="#08303f" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="15" y="23" width="22" height="19" rx="2" fill="#ffe9a8" />
      <text x="26" y="38" textAnchor="middle" fontSize="15" fontWeight="800" fill="#08303f">{who.nick[0]}</text>
    </svg>
  );
}
const time = new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Seoul" });
export const Name = ({ who, at }: { who: Person; at?: number }) => (
  <div className="flex items-center gap-3">
    <House who={who} />
    <div className="min-w-0">
      <p className="font-bold">{who.nick}{who.admin ? "" : " 님"}</p>
      {at ? <p className="text-[.95rem] text-soft">{time.format(at)}</p> : null}
    </div>
  </div>
);

// 한 번에 한 목소리만 나온다. 글은 휴대전화에 들어 있는 음성으로 읽어 준다.
let stopCurrent: (() => void) | undefined;
export const stopSound = () => stopCurrent?.();
export function Listen({ text, voice, src, label = "듣기", className = "line" }: { text?: string | null; voice?: Voice; src?: string; label?: string; className?: string }) {
  const [on, setOn] = useState(false);
  const [error, setError] = useState("");
  const stop = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => stop.current?.(), []);
  const play = () => {
    if (on) return stop.current?.();
    stopSound();
    setError("");
    const url = src ?? (voice ? `/api/media/${voice.id}` : "");
    let ended = false;
    let halt = () => {};
    const done = () => {
      if (ended) return;
      ended = true;
      halt();
      setOn(false);
      if (stopCurrent === done) stopCurrent = undefined;
    };
    const failed = () => { if (!ended) { setError("소리를 내지 못했어요. 다시 눌러 주세요."); done(); } };
    if (url) {
      const a = new Audio(url);
      halt = () => a.pause();
      a.onended = done;
      a.onerror = failed;
      a.play().catch(failed);
    } else {
      if (!("speechSynthesis" in window)) return setError("이 기기에서는 글을 읽어 드릴 수 없어요.");
      const u = new SpeechSynthesisUtterance(text ?? "");
      u.lang = "ko-KR";
      u.rate = 0.9;
      halt = () => speechSynthesis.cancel();
      u.onend = done;
      u.onerror = failed;
      speechSynthesis.speak(u);
    }
    stop.current = stopCurrent = done;
    setOn(true);
  };
  return (
    <>
      <button type="button" className={`btn ${className}`} onClick={play} aria-pressed={on}>
        <svg width="22" height="22" viewBox="0 0 22 22" fill="currentColor" aria-hidden="true">{on ? <path d="M5 4h4v14H5zM13 4h4v14h-4z" /> : <path d="M6 3.5v15L18.5 11z" />}</svg>
        {on ? "멈추기" : label}
      </button>
      {error ? <p role="alert" className="font-semibold text-camellia">{error}</p> : null}
    </>
  );
}
export const Said = ({ text, voice }: { text: string | null; voice: Voice }) => (
  <>
    {text ? <p>{text}</p> : null}
    <div className="flex flex-wrap items-center gap-3">
      <Listen text={text} voice={voice} label={voice ? `목소리 듣기 (${Math.max(1, Math.round(voice.ms / 1000))}초)` : "듣기"} />
    </div>
  </>
);

export function Confirm({ label, ask, yes, onYes }: { label: string; ask: string; yes: string; onYes: () => Promise<unknown> }) {
  const [open, setOpen] = useState(false);
  const { busy, error, act } = useAction();
  if (!open) return <button className="btn plain" onClick={() => setOpen(true)}>{label}</button>;
  return (
    <div className="flex w-full flex-col gap-3 rounded-2xl bg-foam p-4">
      <p className="font-bold">{ask}</p>
      <div className="flex flex-wrap gap-3">
        <button className="btn main" disabled={busy} onClick={() => act(async () => { await onYes(); setOpen(false); })}>{yes}</button>
        <button className="btn line" onClick={() => setOpen(false)}>아니요</button>
      </div>
      <Problem text={error} />
    </div>
  );
}

export function Safety({ who, kind, target, onBlocked }: { who: Person; kind?: string; target?: number; onBlocked: () => void }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState("");
  const { busy, error, act } = useAction();
  if (!open) return <button className="btn plain" onClick={() => setOpen(true)}>신고·차단</button>;
  return (
    <div className="flex w-full flex-col gap-3 rounded-2xl bg-foam p-4">
      {kind && !done ? (
        <>
          <p className="font-bold">어떤 점이 불편하셨어요?</p>
          {REPORT_REASONS.map((reason) => (
            <button key={reason} className="btn line" disabled={busy} onClick={() => act(async () => { await api("POST", "reports", { kind, target, reason }); setDone("신고를 접수했어요. 운영자가 확인할게요."); })}>{reason}</button>
          ))}
        </>
      ) : null}
      {done ? <p role="status" className="font-bold">{done}</p> : null}
      {who.admin || !who.id ? null : <Confirm label={`${who.nick} 님 차단하기`} ask={`${who.nick} 님과 서로 글과 연락이 보이지 않게 돼요. 차단할까요?`} yes="차단할게요" onYes={async () => { await api("POST", "blocks", { userId: who.id }); onBlocked(); }} />}
      <button className="btn plain" onClick={() => setOpen(false)}>닫기</button>
      <Problem text={error} />
    </div>
  );
}
