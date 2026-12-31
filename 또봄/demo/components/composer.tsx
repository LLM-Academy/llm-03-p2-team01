"use client";
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import Gate from "./gate";
import { useDraft, useMe } from "./shell";
import { useDictation } from "./speech";
import { api, Listen, message, Problem, stopSound } from "./ui";

type Payload = { text: string; key: string };

// 말하면 글자로 바뀌는 방식을 먼저 권한다. 목소리는 올리지 않고 글만 올린다.
// letter: 친구에게 보내는 편지. 글로만 보낸다. 말로 쓰면 목소리가 밖으로 나간다는 것은 처음 동의받을 때 알린다.
// 화면을 내리지 않고 보낼 수 있게 쓰는 칸의 높이를 화면에 맞추고, 말로 쓴 편지를 확인할 때는 보내기와 지우고 다시만 둔다(사용자가 2026-12-31에 요청).
// 편지와 이야기방(draft, pin)에서는 고치는 버튼 없이 적힌 글을 누르면 바로 고칠 수 있다(사용자가 2026-12-31에 요청).
// fill: 쓰기 전에는 두 버튼이 할 일의 전부인 화면(편지, 이야기방 글쓰기, 이야깃거리)에서 버튼이 홈의 상자처럼 남는 자리를 가득 채운다(사용자가 2026-12-31에 요청). 아래에 함께 보여줄 것이 있으면 좌우로 놓고 남는 만큼만 키운다.
// tidy: 말로 쓴 편지를 AI가 정리한다. 고치고 보내는 것은 본인이 정한다. 동의를 따로 받는다.
// brief: 친구 요청에 담는 짧은 인사에는 보내기, 다시 말하기, 직접 고치기만 보여준다.
// side: 말로 쓰기와 직접 작성을 좌우로 나란히 놓는다(이야기방과 답장). 글자를 크게 키우면 위아래로 놓인다.
// draft: 여러 단계 중 쓰는 단계에만 쓴다. 화면을 내리지 않아도 되게 쓰는 칸의 높이를 화면에 맞추고 버튼을 두 칸씩 놓는다. 글은 부른 쪽이 갖고 있어 앞뒤로 오가도 남고, 바로 올리지 않고 다음 단계로 넘긴다.
// pin: 쓰는 화면이 따로 있는 댓글과 이야깃거리에 쓴다. draft와 pin은 확인 버튼을 쓰는 칸 바로 밑에 둔다. 글자판이 올라와도 가리지 않고, 쓰기 전부터 보인다.
// comment: 댓글에는 들어 보기와 이어서 말하기를 두지 않고 지우고 다시만 둔다(사용자가 2026-12-31에 요청).
// children: 쓰는 칸 아래에 함께 보여줄 것(고른 사진).
export const Mic = () => <svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><rect x="9" y="3" width="8" height="13" rx="4" fill="currentColor" /><path d="M5 12a8 8 0 0 0 16 0M13 20v3" /></svg>;

const Pencil = () => <svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 22l1.500-6L17 4.500l4.500 4.500L10 20.500zM14 7.500l4.500 4.500" /></svg>;

type Props = {
  audience?: string; action: string; onSend?: (p: Payload) => Promise<unknown>; draft?: { text: string; set: Dispatch<SetStateAction<string>>; next: () => void }; children?: React.ReactNode; pin?: boolean; placeholder?: string; disabled?: boolean; tidy?: boolean; brief?: boolean; letter?: boolean; limit?: number; side?: boolean; fill?: boolean; comment?: boolean;
};
// 쓰신 글이 헛되지 않도록 쓰기 전에 본인 확인을 먼저 안내한다.
export default function Composer(p: Props) {
  return useMe().me.verified ? <Writer {...p} /> : <Gate />;
}

function Writer({ audience, action, onSend, placeholder = "여기에 써 주세요", disabled = false, tidy = false, brief = false, letter = false, limit = 500, side = false, fill = false, draft, children, pin = false, comment = false }: Props) {
  const busyLabel = letter || brief ? "보내고 있어요…" : "올리고 있어요…";
  const [sending, setSending] = useState(false);
  const [own, setOwn] = useState("");
  const [text, setText] = draft ? [draft.text, draft.set] : [own, setOwn];
  const [writing, setWriting] = useState(false);
  const [error, setError] = useState("");
  const alive = useRef(true);
  const key = useRef("");
  const { me, refresh } = useMe();
  const [asking, setAsking] = useState(false);
  const agreed = useRef(false); // 동의가 저장되는 동안 다시 말하기를 눌러도 또 묻지 않는다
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
  useDraft((!draft && !!text.trim()) || speech.on || tidying);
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
    return () => { alive.current = false; };
  }, []);

  const send = async () => {
    if (sending) return;
    stopSound();
    setSending(true);
    setError("");
    key.current ||= crypto.randomUUID();
    try {
      await onSend?.({ text, key: key.current });
      if (!alive.current) return;
      key.current = "";
      setText("");
      setNeat(undefined);
      setWriting(false);
    } catch (e) {
      setError(message(e));
    }
    if (alive.current) setSending(false);
  };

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
  if (fill && !writing && !text) {
    const box = children ? "min-h-36 flex-col px-1! rounded-3xl!" : "min-h-32 gap-5! rounded-3xl! text-left!";
    const name = (label: string, note: string) => <span className="min-w-0 text-[max(19px,min(1.4rem,6.5vw))] leading-tight font-extrabold">{label}<span className="mt-1.5 block text-[max(19px,min(1rem,5vw))] font-normal">{note}</span></span>;
    return (
      <>
        <Problem text={error} />
        <div className={`grid grow auto-rows-fr gap-3 ${letter ? "" : "mb-5"} ${children ? "grid-cols-[repeat(auto-fit,minmax(min(7.4rem,100%),1fr))]" : ""} [&_svg]:size-[min(5rem,10svh,20vw)] [&_svg]:shrink-0`}>
          <button className={`btn main ${box}`} onClick={() => speak()}><Mic />{name("눌러서 말로 쓰기", "말씀을 글로 적어요")}</button>
          <button className={`btn line ${box}`} onClick={() => setWriting(true)}><Pencil />{name("직접 작성할게요", "글자판으로 써요")}</button>
        </div>
        {children}
      </>
    );
  }
  const twin = side && !writing && !text;
  const tight = !!draft || pin; // 쓰는 화면이 따로 있는 글쓰기와 댓글은 화면을 내리지 않아도 모두 보이게 한다
  const direct = letter || tight; // 말로 쓴 글을 누르면 바로 고칠 수 있다
  const TWIN = `flex-col px-1! py-3! ${tight ? "min-h-36! gap-2! text-[1.1rem] [&>svg]:size-12" : "gap-1!"}`; // 쓰는 화면에서는 이 두 칸이 할 일의 전부라 크게 보여준다
  return (
    <>
    <div className={`card ${tight ? "gap-3! p-3!" : letter ? "gap-2! p-4!" : ""}`}>
      {writing || text ? (
        <label className="flex flex-col gap-2 font-bold"><span className={tight ? "sr-only" : undefined}>{writing ? "직접 쓰기" : neat?.ai && text === neat.ai ? "AI가 이렇게 정리했어요" : "이렇게 적었어요"}</span>
          <textarea className={`field font-normal ${tight ? "h-[clamp(5.2rem,calc(100svh-31.8rem),6.5rem)] resize-none px-3! py-2!" : letter ? "h-[clamp(5.2rem,calc(100svh-27.8rem),18rem)] resize-none px-3! py-2!" : ""}`} rows={4} maxLength={limit} value={text} readOnly={(!writing && !direct) || sending} placeholder={placeholder} onFocus={() => { if (direct && !sending) setWriting(true); }} onChange={(e) => { setText(e.target.value); if (tight) setError(""); }} />
        </label>
      ) : null}
      {neat && !neat.ai && !writing && text ? <p role="status" className="text-soft">지금은 AI가 정리하지 못해서 말씀하신 그대로 적었어요.</p> : null}
      {neat?.ai && !writing && text === neat.ai ? <p className="text-soft">뜻이 달라졌는지 읽어 보세요.</p> : null}
      {direct && !writing && text ? <p className="text-soft">글을 누르면 바로 고칠 수 있어요.</p> : null}
      <Problem text={error} />
      {tight && (writing || text.trim()) ? <button className="btn main big" disabled={disabled || sending} onClick={() => { if (!text.trim()) return setError("하고 싶은 말을 먼저 써 주세요."); if (!draft) return send(); stopSound(); draft.next(); }}>{sending ? busyLabel : action}</button> : null}
      {text.trim() ? (
        <>
          {audience ? <p className="font-semibold text-soft">{audience}</p> : null}
          {draft || pin ? null : <button className="btn main big" disabled={disabled || sending} onClick={send}>{sending ? busyLabel : action}</button>}
          {letter ? null : brief ? <button className="btn line" disabled={sending} onClick={() => speak(true)}>다시 말하기</button> : <div className={tight ? "grid grid-cols-[repeat(auto-fit,minmax(min(6.5rem,100%),1fr))] gap-3 [&>.btn]:px-1!" : "flex flex-wrap gap-3"}>
            {comment ? null : <><Listen personal text={text} label="들어 보기" />
            <button className="btn line" disabled={sending} onClick={() => speak()}>이어서 말하기</button></>}
            <button className="btn line" disabled={sending} onClick={() => { setText(""); setNeat(undefined); setWriting(false); }}>지우고 다시</button>
          </div>}
        </>
      ) : twin ? (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(5.4rem,100%),1fr))] gap-3">
          <button className={`btn main ${TWIN}`} onClick={() => speak()}><Mic />눌러서 말로 쓰기</button>
          <button className={`btn line ${TWIN}`} onClick={() => setWriting(true)}><Pencil />직접 작성할게요</button>
        </div>
      ) : <button className={`btn ${tight ? "line" : "main"}`} onClick={() => speak()}><Mic />{brief ? "눌러서 말하기" : "눌러서 말로 쓰기"}</button>}
      {writing || twin || (tight && text.trim()) ? null : letter && text ? <button className="btn line" disabled={sending} onClick={() => { setText(""); setNeat(undefined); setWriting(false); }}>지우고 다시</button> : <button className="btn line" onClick={() => setWriting(true)}>{text ? "직접 고칠게요" : "직접 작성할게요"}</button>}
    </div>
    {/* 편지를 직접 쓸 때는 흰 칸 아래에 세 버튼을 나란히 둔다. */}
    {letter && writing && text.trim() ? (
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(4.2rem,100%),1fr))] gap-2 [&>.btn]:px-1! [&>.btn]:leading-tight [&>p]:col-span-full">
        <Listen personal text={text} label="들어 보기" className="line gap-1!" />
        <button className="btn line" disabled={sending} onClick={() => speak()}>이어서 말하기</button>
        <button className="btn line" disabled={sending} onClick={() => { setText(""); setNeat(undefined); setWriting(false); }}>지우고 다시</button>
      </div>
    ) : null}
    {children}
    </>
  );
}
