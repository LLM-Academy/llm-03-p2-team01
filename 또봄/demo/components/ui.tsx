"use client";
import HobbyPicture from "./hobby-picture";
import { useCallback, useEffect, useRef, useState } from "react";
import { REPORT_REASONS, type Cheer } from "@/lib/options";
import { speak, wakeAudio, type How } from "./voice";

// photo는 본인이 올린 프로필 사진. 볼 수 있을 때만 서버가 담아 보낸다.
export type Person = { id: number; nick: string; admin: boolean; photo?: number | null };
export type Voice = { id: number; ms: number } | null;
export type Tie = { state: "none" | "sent" | "received" | "friend" | "off"; box?: number };
export type PostView = { id: number; author: Person; tie: Tie; text: string | null; voice: Voice; at: number; prompt: string; replies: number; room: "free" | "hobby" | "old" | null; photo: number | null; art: string | null; cheers: Partial<Record<Cheer, number>>; cheer: Cheer | null };

// 열린 칸(확인, 신고·차단, 인사말)은 휴대폰·브라우저 뒤로 가기를 누르면 화면을 떠나지 않고 칸만 닫는다.
// 칸을 열 때 같은 주소로 기록을 하나 남기고, 뒤로 가기로 그 기록을 벗어나면 맨 위 칸을 닫는다.
// 그 자리에서 닫는 버튼(아니요, 닫기)은 dismiss로 남긴 기록까지 지운다.
// 다른 화면으로 옮겨 가며 닫힌 칸의 기록은 나중에 뒤로 가기로 만나면 건너뛴다.
const layers: { key: string; close: () => void }[] = [];
const spent = new Set<string>();
if (typeof window !== "undefined") {
  addEventListener("popstate", (e) => {
    const key = (e.state as { layer?: string } | null)?.layer;
    if (key && spent.has(key)) return history.back();
    const top = layers.at(-1);
    if (top && top.key !== key) { layers.pop(); top.close(); }
  });
}
export function useBackClose(open: boolean, close: () => void) {
  const latest = useRef(close);
  const mine = useRef<{ key: string; close: () => void } | null>(null);
  useEffect(() => { latest.current = close; });
  useEffect(() => {
    if (!open) return;
    const layer = { key: Math.random().toString(36).slice(2), close: () => latest.current() };
    mine.current = layer;
    layers.push(layer);
    // 주소 없이 부르면 Next.js가 자기 기록 정보를 복사해 넣는다.
    history.pushState({ layer: layer.key }, "");
    return () => {
      const i = layers.indexOf(layer);
      if (i >= 0) { layers.splice(i, 1); spent.add(layer.key); }
    };
  }, [open]);
  // 그 자리에서 닫기: 맨 위 칸이고 아직 그 기록에 있으면 뒤로 가기로 닫는다. 아니면 바로 닫는다.
  return useCallback(() => {
    const layer = mine.current;
    if (layer && layers.at(-1) === layer && (history.state as { layer?: string } | null)?.layer === layer.key) history.back();
    else latest.current();
  }, []);
}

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
// 시연용 배포에서는 링크를 새로 열 때마다 가입 화면부터 보여준다. 이 탭에서 들어왔는지를 탭이 열려 있는 동안만 적어 둔다.
const HERE = "ttobom_here";
export const markHere = () => { try { sessionStorage.setItem(HERE, "1"); } catch {} };
export const isHere = () => { try { return !!sessionStorage.getItem(HERE); } catch { return true; } };
export const enterAs = (id: number) => api("POST", "demo/enter", { id }).then(markHere).then(() => location.assign("/"));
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

export const Problem = ({ text }: { text: string }) => (text ? <p role="alert" className="rounded-xl bg-coral/10 px-4 py-3 font-semibold text-coral">{text}</p> : null);
export const Loading = ({ error, reload }: { error: string; reload: () => void }) =>
  error ? <div className="page"><Problem text={error} /><button className="btn line" onClick={reload}>다시 불러오기</button></div> : <p className="page text-soft" role="status">불러오고 있어요…</p>;

// 사진이 없는 회원의 기본 프로필. 한지 꽃 가운데에 별명 첫 글자를 넣고, 꽃 색 여섯 가지로 회원을 나눈다.
// 꽃 그림은 design/profile/render_hanji.mjs로 만든다. square는 네모난 그림 자리에 넣을 때 쓴다. 모서리를 깎지 않고 다 채운다.
export function House({ who, size = 56, square }: { who: Person; size?: number; square?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element
  if (who.photo) return <img src={`/api/media/${who.photo}`} alt="" draggable={false} width={size} height={size} style={{ width: size, height: size }} className={`shrink-0 object-cover ${square ? "" : "rounded-[38%]"}`} />;
  return (
    <svg width={size} height={size} viewBox="0 0 52 52" aria-hidden="true" className={`shrink-0 ${square ? "" : "rounded-[38%]"}`}>
      <image href={`/profile/hanji-${who.admin ? "admin" : who.id % 6}.webp`} width="52" height="52" />
      <text x="26" y="33" textAnchor="middle" fontSize="20" fontWeight="800" fill="#2a2620">{who.nick[0]}</text>
    </svg>
  );
}
const time = new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Seoul" });
// 편지함 탭과 편지 버튼에 함께 쓰는 봉투 그림
export const ENVELOPE = "M4 7h20v15H4zM4 8l10 8 10-8";
export const Envelope = () => <svg width="26" height="26" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true" className="shrink-0"><path d={ENVELOPE} /></svg>;
const clock = new Intl.DateTimeFormat("ko-KR", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Seoul" });
const day = new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric", timeZone: "Asia/Seoul" });
export const letterTime = (at: number) => clock.format(at);
export const letterDay = (at: number) => day.format(at);
// 대화 목록의 시각. 오늘 온 것은 시간, 그 전 것은 날짜로 보여준다.
export const letterWhen = (at: number) => (day.format(at) === day.format(Date.now()) ? clock.format(at) : day.format(at));
export const Name = ({ who, at }: { who: Person; at?: number }) => (
  <div className="flex items-center gap-3">
    <House who={who} />
    <div className="min-w-0">
      <p className="font-bold">{who.nick}{who.admin ? "" : " 님"}</p>
      {at ? <p className="text-[.95rem] text-soft">{time.format(at)}</p> : null}
    </div>
  </div>
);

// 한 번에 한 목소리만 나온다. 글은 구글 음성(voice.ts)으로 읽고, 안 되면 휴대전화에 들어 있는 음성으로 읽어 준다.
let stopCurrent: (() => void) | undefined;
export const stopSound = () => stopCurrent?.();
// AI 캐릭터의 대답이나 가입 질문처럼 말로 주고받을 때만 바로 읽는다. 읽지 못하는 기기에서는 글만 보인다.
// then은 다 읽은 뒤 한 번 부른다. 다 읽었다고 알리지 않는 기기를 위해 글 길이만큼 기다린 뒤에도 부른다. 중간에 멈추면 부르지 않는다.
export function readAloud(text: string, then?: () => void, how: How = {}) {
  stopSound();
  let over = false;
  const finish = (go: boolean) => {
    if (over) return;
    over = true;
    clearTimeout(late);
    if (stopCurrent === cancel) stopCurrent = undefined;
    if (go) then?.();
  };
  let halt = () => {};
  const cancel = () => { finish(false); halt(); };
  let late = setTimeout(() => { halt(); finish(true); }, 12_000 + text.length * 500);
  stopCurrent = cancel;
  const device = () => {
    const can = "speechSynthesis" in window;
    clearTimeout(late);
    late = setTimeout(() => finish(true), can ? 4000 + text.length * 300 : 1500);
    if (!can) return;
    halt = () => speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "ko-KR";
    u.rate = 0.9;
    u.onend = u.onerror = () => finish(true);
    speechSynthesis.speak(u);
  };
  halt = speak(text, how, () => finish(true), (started) => { if (over) return; if (started) finish(true); else device(); });
}
// 아이폰은 누를 때 소리를 한 번 열어 두어야 화면이 바뀐 뒤에 저절로 읽을 수 있다. 편지로 가는 링크와 봉투를 누를 때 부른다.
// 빈 말을 바로 취소하지 않는다. 크롬을 켜고 처음 내는 소리를 시작하자마자 취소하면 그 뒤의 말이 나오지 않는다.
export const wakeVoice = () => { stopSound(); wakeAudio(); if ("speechSynthesis" in window) speechSynthesis.speak(new SpeechSynthesisUtterance(" ")); };
// 긴 글을 한 번에 읽으면 중간에 멎는 브라우저가 있어 문장이나 낱말 사이에서 나눠 읽는다.
const pieces = (text: string) => (text.match(/[\s\S]{1,120}[.!?\n](?=\s|$)|[\s\S]{1,120}(?=\s|$)|[\s\S]{1,120}/g) ?? []).map((t) => t.trim()).filter(Boolean);
// auto: 화면이 열리고 그 시간(ms)이 지나면 바로 읽는다. 편지를 눌러 펼쳤을 때와 봄이가 인생 이야기에 적은 글을 보여줄 때만 쓴다.
// personal: 편지처럼 AI 회사로 보내는 데 따로 동의받지 않은 글. 발표용 데모가 아니면 기기 음성으로만 읽는다(lib/api.ts의 voiceInput).
// onEnd: 멈추지 않고 끝까지 읽었을 때만 부른다. speaker: 말풍선 옆에 두는 스피커 모양.
export function Listen({ text, voice, src, label = "듣기", className = "line", rate = 0.9, auto, speaker = false, personal, onStart, onEnd }: { text?: string | null; voice?: Voice; src?: string; label?: string; className?: string; rate?: number; auto?: number; speaker?: boolean; personal?: boolean; onStart?: () => void; onEnd?: () => void;}) {
  const [on, setOn] = useState(false);
  const [error, setError] = useState("");
  const stop = useRef<(() => void) | undefined>(undefined);
  const lines = useRef<SpeechSynthesisUtterance[]>([]); // 읽는 동안 붙들어 두지 않으면 끝났다는 신호가 오지 않을 수 있다
  const whenDone = useRef(onEnd);
  useEffect(() => { whenDone.current = onEnd; });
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
    const finish = () => { if (!ended) { done(); whenDone.current?.(); } };
    const failed = () => { if (!ended) { setError("소리를 내지 못했어요. 다시 눌러 주세요."); done(); } };
    if (url) {
      const a = new Audio(url);
      halt = () => a.pause();
      a.onended = finish;
      a.onerror = failed;
      a.play().catch(failed);
    } else {
      if (!text?.trim()) return;
      const device = () => {
        if (!("speechSynthesis" in window)) { setError("이 기기에서는 글을 읽어 드릴 수 없어요."); return done(); }
        halt = () => speechSynthesis.cancel();
        lines.current = pieces(text).map((t) => {
          const u = new SpeechSynthesisUtterance(t);
          u.lang = "ko-KR";
          u.rate = rate;
          u.onerror = failed;
          return u;
        });
        lines.current.at(-1)!.onend = finish;
        lines.current.forEach((u) => speechSynthesis.speak(u));
      };
      halt = speak(text, { slow: rate < 0.8, personal }, finish, (started) => { if (ended) return; if (started) failed(); else device(); });
    }
    stop.current = stopCurrent = done;
    setOn(true);
    onStart?.();
  };
  const first = useRef(play);
  useEffect(() => {
    if (auto === undefined) return;
    const t = setTimeout(() => first.current(), auto);
    return () => clearTimeout(t);
  }, [auto]);
  return (
    <>
      <button type="button" className={`btn ${speaker ? "flex-col gap-0! px-1! py-1! text-[.95rem] leading-tight text-umber" : className}`} onClick={play} aria-pressed={on}>
        {speaker && !on ? <svg width="30" height="30" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d="M4 11h5l6-5v16l-6-5H4z" fill="currentColor" /><path d="M19 10.5a5 5 0 0 1 0 7M22 7a10 10 0 0 1 0 14" /></svg>
          : <svg width={speaker ? 30 : 22} height={speaker ? 30 : 22} viewBox="0 0 22 22" fill="currentColor" aria-hidden="true">{on ? <path d="M5 4h4v14H5zM13 4h4v14h-4z" /> : <path d="M6 3.5v15L18.5 11z" />}</svg>}
        {on ? "멈추기" : label}
      </button>
      {error ? <p role="alert" className="font-semibold text-coral">{error}</p> : null}
    </>
  );
}
// 이야기에 붙은 사진. 옛날 사진의 가장자리가 잘리지 않게 통째로 보여준다. 누르면 화면 가득 크게 보여준다.
export function PostPhoto({ post }: { post: PostView }) {
  const [open, setOpen] = useState(false);
  const dismiss = useBackClose(open, () => setOpen(false));
  const show = useCallback((el: HTMLDialogElement | null) => { if (el && !el.open) el.showModal(); }, []);
  if (!post.photo && !post.art) return null;
  const alt = `${post.author.nick} 님이 올린 사진`;
  // eslint-disable-next-line @next/next/no-img-element
  const photo = (size: string) => <img src={`/api/media/${post.photo}`} alt={alt} className={`object-contain ${size}`} />;
  return (
    <>
      <button type="button" aria-haspopup="dialog" className="relative block w-full text-left" onClick={() => setOpen(true)}>
        {post.photo ? photo("max-h-[28rem] w-full rounded-2xl bg-cream") : <span className="block w-full overflow-hidden rounded-2xl"><HobbyPicture art={post.art!} /></span>}
        <span className="absolute bottom-2 left-2 rounded-2xl bg-ink/80 px-3 py-1 text-[.95rem] font-bold text-white">{post.photo ? "" : "시연용 그림 · "}크게 보기</span>
      </button>
      {open ? (
        <dialog ref={show} aria-label="사진 크게 보기" className="m-0 h-dvh max-h-none w-screen max-w-none bg-ink p-0" onCancel={(e) => { e.preventDefault(); dismiss(); }}>
          <div className="flex h-full flex-col">
            <div className="flex min-h-0 flex-1 items-center justify-center">
              {post.photo ? photo("h-full w-full") : <div style={{ width: "min(100%, calc((100dvh - 6rem) * 5 / 3))" }}><HobbyPicture art={post.art!} /></div>}
            </div>
            <div className="p-4"><button type="button" className="btn main w-full" onClick={dismiss}>닫기</button></div>
          </div>
        </dialog>
      ) : null}
    </>
  );
}
// read: 글도 소리로 읽는 버튼을 둔다. 끄면 목소리만 올린 글에만 듣기를 남긴다.
export const Said = ({ text, voice, read = true }: { text: string | null; voice: Voice; read?: boolean }) => (
  <>
    {text ? <p>{text}</p> : null}
    {read || voice ? <div className="flex flex-wrap items-center gap-3">
      <Listen personal text={text} voice={voice} label={voice ? `목소리 듣기 (${Math.max(1, Math.round(voice.ms / 1000))}초)` : "듣기"} />
    </div> : null}
  </>
);

// leaves: onYes가 다른 화면으로 옮겨 가면 true. 이때는 남긴 기록을 지우지 않는다(지우면 화면 이동과 부딪힌다).
export function Confirm({ label, ask, yes, onYes, leaves = false }: { label: string; ask: string; yes: string; onYes: () => Promise<unknown>; leaves?: boolean }) {
  const [open, setOpen] = useState(false);
  const { busy, error, act } = useAction();
  const dismiss = useBackClose(open, () => setOpen(false));
  if (!open) return <button className="btn plain" onClick={() => setOpen(true)}>{label}</button>;
  return (
    <div className="flex w-full flex-col gap-3 rounded-2xl bg-butter p-4">
      <p className="font-bold">{ask}</p>
      <div className="flex flex-wrap gap-3">
        <button className="btn main" disabled={busy} onClick={() => act(async () => { await onYes(); if (leaves) setOpen(false); else dismiss(); })}>{yes}</button>
        <button className="btn line" onClick={dismiss}>아니요</button>
      </div>
      <Problem text={error} />
    </div>
  );
}

// wide: 편지함에서 두 버튼을 '편지 쓰기'만 한 크기로 나란히 놓는다. 글자를 크게 키우면 위아래로 놓인다.
export const WIDE = "grid grid-cols-[repeat(auto-fit,minmax(min(5.4rem,100%),1fr))] gap-3 [&>div]:col-span-full [&>button]:min-h-(--tall) [&>button]:border-2 [&>button]:border-wheat [&>button]:bg-white [&>button]:px-2 [&>button]:text-[max(19px,min(1.35rem,7.4vw))] [&>button]:leading-tight [&>button]:text-umber [&>button]:no-underline";
export function Safety({ who, kind, target, label = "신고·차단", wide = false, onBlocked }: { who: Person; kind?: string; target?: number; label?: string; wide?: boolean; onBlocked: () => void }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState("");
  const { busy, error, act } = useAction();
  const dismiss = useBackClose(open, () => setOpen(false));
  if (!open) return <button className="btn plain" onClick={() => setOpen(true)}>{label}</button>;
  return (
    <div className="flex w-full flex-col gap-3 rounded-2xl bg-butter p-4">
      {kind && !done ? (
        <>
          <p className="font-bold">어떤 점이 불편하셨어요?</p>
          {REPORT_REASONS.map((reason) => (
            <button key={reason} className="btn line" disabled={busy} onClick={() => act(async () => { await api("POST", "reports", { kind, target, reason }); setDone("신고를 접수했어요. 운영자가 확인할게요."); })}>{reason}</button>
          ))}
        </>
      ) : null}
      {done ? <p role="status" className="font-bold">{done}</p> : null}
      <div className={wide ? WIDE : "contents"}>
        {who.admin || !who.id ? null : <Confirm label={`${who.nick} 님 차단하기`} ask={`${who.nick} 님과 서로 글과 연락이 보이지 않게 돼요. 차단할까요?`} yes="차단할게요" onYes={async () => { await api("POST", "blocks", { userId: who.id }); onBlocked(); }} leaves />}
        <button className="btn plain" onClick={dismiss}>닫기</button>
      </div>
      <Problem text={error} />
    </div>
  );
}
