"use client";
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { MAX_MS } from "@/lib/options";
import Gate from "./gate";
import { useDraft, useMe } from "./shell";
import { useDictation } from "./speech";
import { api, Listen, message, Problem, stopSound, useBackClose, WIDE } from "./ui";

type Clip = { blob: Blob; url: string; ms: number };
type Payload = { text: string; mediaId: number | null; key: string };
const TYPES = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"];
const clock = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;

// dictate: 말하면 글자로 바뀌는 방식을 먼저 권한다. 노래잔치에는 쓰지 않는다(외부 전송 없음).
// letter: 친구에게 보내는 편지. 글로만 보낸다. 말로 쓰면 목소리가 밖으로 나간다는 것은 처음 동의받을 때 알린다.
// tidy: 말로 쓴 편지를 AI가 정리한다. 말씀하신 그대로도 남겨 두고, 보내는 것은 본인이 정한다. 동의를 따로 받는다.
// brief: 친구 요청에 담는 짧은 인사에는 보내기, 다시 말하기, 직접 고치기만 보여준다.
// side: 말로 쓰기와 직접 작성을 좌우로 나란히 놓는다(이야기방과 답장). 글자를 크게 키우면 위아래로 놓인다.
// draft: 여러 단계 중 쓰는 단계에만 쓴다. 화면을 내리지 않아도 되게 쓰는 칸의 높이를 화면에 맞추고 버튼을 두 칸씩 놓는다. 글은 부른 쪽이 갖고 있어 앞뒤로 오가도 남고, 바로 올리지 않고 다음 단계로 넘긴다.
// pin: 쓰는 화면이 따로 있는 댓글과 이야깃거리에 쓴다. draft와 pin은 확인 버튼을 쓰는 칸 바로 밑에 둔다. 글자판이 올라와도 가리지 않고, 쓰기 전부터 보인다.
// children: 쓰는 칸 아래에 함께 보여줄 것(고른 사진).
// 녹음은 한 번 눌러 시작하고 다시 눌러 마친다. 들어 본 뒤 직접 올려야 게시된다.
export const Mic = () => <svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><rect x="9" y="3" width="8" height="13" rx="4" fill="currentColor" /><path d="M5 12a8 8 0 0 0 16 0M13 20v3" /></svg>;

const Pencil = () => <svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 22l1.500-6L17 4.500l4.500 4.500L10 20.500zM14 7.500l4.500 4.500" /></svg>;

// 편지를 보내기 전에 화면 가운데에 띄워 한 번 더 묻는다. 휴대폰 뒤로 가기로 닫으면 쓰던 편지로 돌아간다.
function SendAsk({ onYes, onClose }: { onYes: () => void; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const dismiss = useBackClose(true, onClose);
  useEffect(() => { const d = box.current; d?.showModal(); return () => d?.close(); }, []);
  return (
    <dialog ref={box} aria-labelledby="send-title" onCancel={(e) => { e.preventDefault(); dismiss(); }} className="m-auto max-h-[92svh] w-[calc(100%-2.5rem)] max-w-md overflow-y-auto rounded-3xl bg-butter p-5 text-ink backdrop:bg-black/60">
      <p id="send-title" className="mb-5 text-center text-[1.3rem] font-bold">답장은 한 번만 보낼 수 있어요. 이대로 보낼까요?</p>
      <div className={WIDE}>
        <button className="btn" onClick={() => { dismiss(); onYes(); }}>네, 보낼게요</button>
        <button className="btn" onClick={dismiss}>더 고칠래요</button>
      </div>
    </dialog>
  );
}

type Props = {
  audience?: string; action: string; onSend?: (p: Payload) => Promise<unknown>; draft?: { text: string; set: Dispatch<SetStateAction<string>>; next: () => void }; children?: React.ReactNode; pin?: boolean; purpose?: "talk" | "festival"; placeholder?: string; disabled?: boolean; dictate?: boolean; tidy?: boolean; record?: boolean; brief?: boolean; letter?: boolean; limit?: number; side?: boolean;
};
// 쓰신 글이 헛되지 않도록 쓰기 전에 본인 확인을 먼저 안내한다.
export default function Composer(p: Props) {
  return useMe().me.verified ? <Writer {...p} /> : <Gate />;
}

function Writer({ audience, action, onSend, purpose = "talk", placeholder = "여기에 써 주세요", disabled = false, dictate = false, tidy = false, record = true, brief = false, letter = false, limit = 500, side = false, draft, children, pin = false }: Props) {
  const max = MAX_MS[purpose];
  const busyLabel = letter || brief ? "보내고 있어요…" : "올리고 있어요…";
  const sing = purpose === "festival"; // 노래잔치는 노래만 받고 글로 쓰는 칸을 두지 않는다
  const [mode, setMode] = useState<"idle" | "asking" | "recording" | "sending">("idle");
  const [clip, setClip] = useState<Clip>();
  const [own, setOwn] = useState("");
  const [text, setText] = draft ? [draft.text, draft.set] : [own, setOwn];
  const [writing, setWriting] = useState(false);
  const [ms, setMs] = useState(0);
  const [error, setError] = useState("");
  const rec = useRef<MediaRecorder | undefined>(undefined);
  const keep = useRef(true);
  const alive = useRef(true);
  const uploaded = useRef<number | null>(null);
  const key = useRef("");
  const url = clip?.url;
  const { me, refresh } = useMe();
  const [asking, setAsking] = useState(false);
  const agreed = useRef(false); // 동의가 저장되는 동안 다시 말하기를 눌러도 또 묻지 않는다
  const [sure, setSure] = useState(false); // 편지는 한 번만 보낼 수 있어 보내기 전에 한 번 더 묻는다
  const [neat, setNeat] = useState<{ raw: string; ai: string | null }>();
  const [tidying, setTidying] = useState(false);
  // 다시 말하기: 새 말씀이 들어온 뒤에야 앞의 글을 바꾼다. 아무 말도 없으면 그대로 남는다.
  const [again, setAgain] = useState(false);
  const arrange = async (said: string) => {
    // AI가 정리한 글을 고치지 않았다면 처음 말씀에 이어 붙여 한꺼번에 다시 정리한다.
    const raw = `${again ? "" : neat && text === neat.ai ? neat.raw : text} ${said}`.trim().slice(0, 1000);
    setTidying(true);
    const ai = await api<{ text: string | null }>("POST", "ai/tidy", { text: raw, letter }).then((r) => r.text, () => null);
    if (!alive.current) return;
    setTidying(false);
    setNeat({ raw, ai });
    if (again) setWriting(false);
    setText(ai ?? raw.slice(0, 500));
  };
  // 듣는 도중에 직접 쓰기로 바꾸면 하신 말씀은 AI에 보내지 않고 그대로 남기며, 못 들었다는 안내는 띄우지 않는다.
  const byHand = useRef(false);
  const speech = useDictation((said) => { if (tidy && !byHand.current) arrange(said); else { setText((t) => `${again ? "" : t} ${said}`.trim().slice(0, limit)); if (again) setWriting(false); } }, (t) => setError(byHand.current ? "" : t));
  useDraft((!draft && !!text.trim()) || !!clip || mode === "recording" || speech.on || tidying);
  const speak = (over = false) => {
    byHand.current = false;
    setAgain(over);
    stopSound();
    setError("");
    if (!agreed.current && (!me.speech || (tidy && !me.tidyLetter))) return setAsking(true);
    speech.start();
  };
  const agree = () => {
    setAsking(false);
    agreed.current = true;
    speech.start();
    api("POST", "me/speech", { on: true, tidyLetter: tidy }).then(refresh, () => {});
  };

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
      setWriting(!sing);
      return setError(sing ? "이 기기에서는 녹음할 수 없어요. 크롬이나 사파리로 열어 주세요." : "이 기기에서는 녹음할 수 없어요. 글로 남겨 주세요.");
    }
    setMode("asking");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setMode("idle");
      setWriting(!sing);
      return setError(sing ? "마이크를 쓸 수 없어요. 마이크를 허용하고 다시 눌러 주세요." : "마이크를 쓸 수 없어요. 아래에 글로 남기셔도 괜찮아요.");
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
      if (length < 700 || !parts.length) return setError(sing ? "녹음이 너무 짧아요. 다시 한 번 불러 주세요." : "녹음이 너무 짧아요. 다시 한 번 말씀해 주세요.");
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
      await onSend?.({ text, mediaId: clip ? uploaded.current : null, key: key.current });
      if (!alive.current) return;
      key.current = "";
      uploaded.current = null;
      setClip(undefined);
      setText("");
      setNeat(undefined);
      setWriting(false);
    } catch (e) {
      setError(message(e));
    }
    if (alive.current) setMode("idle");
  };

  const ready = !!clip || !!text.trim();
  if (speech.on) {
    return (
      <div className="card">
        <p role="status" className="flex items-center justify-center gap-3 text-[1.2rem] font-extrabold text-coral"><span className="pulse size-4 rounded-full bg-coral" />듣고 있어요</p>
        <p className="min-h-24 rounded-xl bg-cream px-4 py-3">{[again ? "" : text, speech.live].filter(Boolean).join(" ") || <span className="text-soft">천천히 말씀하시면 글자로 적어 드려요.</span>}</p>
        <button className="btn main" onClick={speech.stop}>다 말했어요</button>
        {again ? null : <button className="btn line" onClick={() => { byHand.current = true; setWriting(true); speech.stop(); }}>직접 작성할게요</button>}
      </div>
    );
  }
  if (tidying) return <div className="card"><p role="status" className="flex items-center justify-center gap-3 py-6 text-[1.2rem] font-extrabold text-bark"><span className="pulse size-4 rounded-full bg-bark" />말씀을 정리하고 있어요</p></div>;
  if (asking) {
    return (
      <div className="card">
        <h2>말씀을 글로 바꿔 드릴까요?</h2>
        <p>글로 바꾸는 동안 목소리가 구글이나 애플 같은 브라우저 회사의 서버로 보내져요. {brief || letter ? "상대에게는 글만 가요." : "또봄에는 글만 남아요."}</p>
        {tidy ? <p>바뀐 글은 AI 회사(미국 구글)에 보내 읽기 쉽게 정리해요. 구글이 한동안 보관하고, 서비스를 고치는 데 쓰거나 사람이 읽어 볼 수 있어요. 이름, 전화번호, 주소는 말씀하지 마세요. {letter ? "보내기 전에 꼭 보여 드려요. 친구가 보낸 편지는 AI에 보내지 않아요." : "올리기 전에 꼭 보여 드려요."}</p> : null}
        <button className="btn main" onClick={agree}>동의하고 말하기</button>
        <button className="btn line" onClick={() => { setAsking(false); setWriting(true); }}>직접 작성할게요</button>
      </div>
    );
  }
  if (dictate && (mode === "idle" || mode === "sending") && !clip) {
    const sending = mode === "sending";
    const twin = side && !writing && !text;
    const tight = !!draft || pin; // 쓰는 화면이 따로 있는 글쓰기와 댓글은 화면을 내리지 않아도 모두 보이게 한다
    const TWIN = `flex-col px-1! py-3! ${tight ? "min-h-36! gap-2! text-[1.1rem] [&>svg]:size-12" : "gap-1!"}`; // 쓰는 화면에서는 이 두 칸이 할 일의 전부라 크게 보여준다
    return (
      <>
      {/* 편지는 제목 바로 아래에 세 버튼을 나란히 둔다. 첫 글자를 쓸 때 쓰는 칸이 밀리지 않게 빈 칸일 때도 흐리게 보여준다. */}
      {letter && (writing || text) ? (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(4.2rem,100%),1fr))] gap-2 [&>.btn]:px-1! [&>.btn]:leading-tight [&>p]:col-span-full">
          {text.trim() ? <Listen text={text} label="들어 보기" className="line gap-1!" /> : <button className="btn line" disabled>들어 보기</button>}
          <button className="btn line" disabled={sending || !text.trim()} onClick={() => speak()}>이어서 말하기</button>
          <button className="btn line" disabled={sending || !text.trim()} onClick={() => { setText(""); setNeat(undefined); setWriting(false); }}>지우고 다시</button>
        </div>
      ) : null}
      {sure ? <SendAsk onYes={send} onClose={() => setSure(false)} /> : null}
      <div className={`card ${tight ? "gap-3! p-3!" : ""}`}>
        {writing || text ? (
          <label className="flex flex-col gap-2 font-bold"><span className={tight ? "sr-only" : undefined}>{writing ? "직접 쓰기" : neat?.ai && text === neat.ai ? "AI가 이렇게 정리했어요" : "이렇게 적었어요"}</span>
            <textarea className={`field font-normal ${tight ? "h-[clamp(5.2rem,calc(100svh-31.3rem),6.5rem)] resize-none px-3! py-2!" : ""}`} rows={letter ? 8 : 4} maxLength={limit} value={text} readOnly={!writing || sending} placeholder={placeholder} onChange={(e) => { setText(e.target.value); if (tight) setError(""); }} />
          </label>
        ) : null}
        {neat && !neat.ai && !writing && text ? <p role="status" className="text-soft">지금은 AI가 정리하지 못해서 말씀하신 그대로 적었어요.</p> : null}
        {neat?.ai && !writing && text ? (
          <>
            {text === neat.ai ? <p className="text-soft">뜻이 달라진 곳은 없는지 읽어 보세요.</p> : null}
            <button className="btn plain self-start" disabled={sending} onClick={() => setText(text === neat.ai ? neat.raw.slice(0, 500) : neat.ai!)}>{text === neat.ai ? "말한 그대로 보기" : "정리한 글로 보기"}</button>
          </>
        ) : null}
        <Problem text={error} />
        {tight && (writing || text.trim()) ? <button className="btn main border-2 border-bark" disabled={disabled || sending} onClick={() => { if (!text.trim()) return setError("하고 싶은 말을 먼저 써 주세요."); if (!draft) return send(); stopSound(); draft.next(); }}>{sending ? busyLabel : action}</button> : null}
        {text.trim() ? (
          <>
            {audience ? <p className="font-semibold text-soft">{audience}</p> : null}
            {draft || pin ? null : <button className="btn main" disabled={disabled || sending} onClick={letter ? () => setSure(true) : send}>{sending ? busyLabel : action}</button>}
            {letter ? null : brief ? <button className="btn line" disabled={sending} onClick={() => speak(true)}>다시 말하기</button> : <div className={tight ? "grid grid-cols-[repeat(auto-fit,minmax(min(6.5rem,100%),1fr))] gap-3 [&>.btn]:px-1!" : "flex flex-wrap gap-3"}>
              <Listen text={text} label="들어 보기" />
              <button className="btn line" disabled={sending} onClick={() => speak()}>이어서 말하기</button>
              <button className="btn line" disabled={sending} onClick={() => { setText(""); setNeat(undefined); setWriting(false); }}>지우고 다시</button>
              {tight && !writing ? <button className="btn line" disabled={sending} onClick={() => setWriting(true)}>직접 고칠게요</button> : null}
            </div>}
          </>
        ) : twin ? (
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(5.4rem,100%),1fr))] gap-3">
            <button className={`btn main ${TWIN}`} onClick={() => speak()}><Mic />눌러서 말로 쓰기</button>
            <button className={`btn line ${TWIN}`} onClick={() => setWriting(true)}><Pencil />직접 작성할게요</button>
          </div>
        ) : <button className={`btn ${tight ? "line" : "main"}`} onClick={() => speak()}><Mic />{brief ? "눌러서 말하기" : "눌러서 말로 쓰기"}</button>}
        {writing || twin || (tight && text.trim()) ? null : <button className="btn line" onClick={() => setWriting(true)}>{text ? "직접 고칠게요" : "직접 작성할게요"}</button>}
        {writing || text || !record || letter ? null : <button className="btn plain" onClick={start}>목소리 그대로 올리기</button>}
      </div>
      {children}
      </>
    );
  }
  return (
    <div className="card">
      {mode === "recording" ? (
        <>
          <p role="status" className="flex items-center justify-center gap-3 text-[1.2rem] font-extrabold text-coral"><span className="pulse size-4 rounded-full bg-coral" />녹음하고 있어요</p>
          <p className="text-center text-[2rem] leading-none font-extrabold tabular-nums">{clock(ms)}<span className="text-[1rem] font-semibold text-soft"> / {clock(max)}</span></p>
          <button className="btn main" onClick={() => stop(true)}>{sing ? "다 불렀어요" : "다 말했어요"}</button>
          <button className="btn plain" onClick={() => stop(false)}>취소</button>
        </>
      ) : clip ? (
        <>
          <p className="font-bold">녹음을 마쳤어요. 올리기 전에 들어 보세요.</p>
          <div className="flex flex-wrap gap-3">
            <Listen src={clip.url} label={`${sing ? "내 노래" : "내 목소리"} 듣기 (${Math.max(1, Math.round(clip.ms / 1000))}초)`} />
            <button className="btn line" disabled={mode !== "idle"} onClick={start}>다시 녹음하기</button>
            <button className="btn plain" disabled={mode !== "idle"} onClick={() => setClip(undefined)}>녹음 지우기</button>
          </div>
        </>
      ) : (
        <button className={`btn main ${sing ? "min-h-24! text-[max(19px,min(1.5rem,9vw))]!" : ""}`} disabled={mode !== "idle"} onClick={start}>
          <Mic />
          {mode === "asking" ? "마이크를 켜고 있어요…" : sing ? "노래 부르기" : `눌러서 말하기 (${max / 1000}초까지)`}
        </button>
      )}
      {mode === "recording" ? null : writing ? (
        <label className="flex flex-col gap-2 font-bold">글로 쓰기
          <textarea className="field font-normal" rows={3} maxLength={500} value={text} placeholder={placeholder} onChange={(e) => { setText(e.target.value); }} />
        </label>
      ) : clip || sing ? null : <button className="btn line" onClick={() => setWriting(true)}>직접 작성할게요</button>}
      <Problem text={error} />
      {ready && mode !== "recording" ? (
        <>
          <p className="font-semibold text-soft">{audience}</p>
          <button className="btn main" disabled={mode !== "idle" || disabled} onClick={send}>{mode === "sending" ? busyLabel : action}</button>
        </>
      ) : null}
    </div>
  );
}
