"use client";
import Link from "next/link";
import { use, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useDictation } from "@/components/speech";
import { useMe } from "@/components/shell";
import { api, Confirm, markHere, message, Problem, readAloud, stopSound, useAction } from "@/components/ui";
import { nickOf } from "@/lib/answer";
import { GUS, LIKE_EXAMPLES, RELATIONS } from "@/lib/options";
import { regionOf } from "@/lib/region";

const ASKS = [
  { title: "만 65세 이상이세요?", hint: "", say: "" }, // 소리로 묻지 않고 큰 칸을 누르게 한다
  { title: "어떻게 불러 드릴까요?", hint: "“해운대댁이라고 불러 주세요”", say: "어떻게 불러 드릴까요? 별명을 말씀해 주세요." },
  { title: "어떤 것을 좋아하세요?", hint: "“아침마다 산에 가고, 손주 옷도 떠 주고 그래요”", say: "어떤 것을 좋아하세요? 길게 말씀하셔도 돼요." },
  { title: "어디에 사세요?", hint: "“해운대구에 살아요”", say: "어디에 사세요? 무슨 구인지만 말씀해 주세요." },
  { title: "어떤 친구를 만나고 싶으세요?", hint: "“저녁에 이야기 나눌 사람이면 좋겠어요”", say: "어떤 친구를 만나고 싶으세요?" },
];
const [AGE, NICK, LIKES, PLACE, FRIEND] = [0, 1, 2, 3, 4]; // 질문 차례
const LAST = ASKS.length;
const LOST = ["", "별명을 듣지 못했어요. 다시 말씀해 주세요.", "좋아하시는 것을 찾지 못했어요. 즐겨 하시는 일을 다시 말씀해 주세요.", "무슨 구에 사시는지 다시 말씀해 주세요. “해운대구”처럼요.", "어떤 친구가 좋으신지 다시 말씀해 주세요."];
const PAUSE = 2000; // 이만큼 조용하면 저절로 마치고 다음 질문으로 간다
const LONG_PAUSE = 3000; // 좋아하는 것은 생각하며 길게 말씀하시므로 더 기다린다
const TRIES = 3; // 이만큼 알아듣지 못하면 저절로 다시 묻기를 멈춘다
const TOO_YOUNG = "또봄은 만 65세 이상 어르신을 위한 곳이에요. 죄송하지만 지금은 들어오실 수 없어요.";

const Cell = ({ on, label, disabled = false, onClick }: { on: boolean; label: string; disabled?: boolean; onClick: () => void }) => (
  <button type="button" aria-pressed={on} disabled={disabled} onClick={onClick} className={`min-h-14 rounded-2xl border-2 px-1 leading-tight font-bold disabled:opacity-50 ${on ? "border-bark bg-bark text-white" : "border-line bg-white"}`}>{label}</button>
);
const GRID = "grid grid-cols-[repeat(auto-fit,minmax(min(7rem,100%),1fr))] gap-2";

// 다섯 질문이 함께 쓰는 칸. 크기와 모양은 홈의 '봄이와 이야기하기', '새 이웃 만나기'(components/home-tabs.tsx)와 맞춘다. 그림과 글자가 늘 같은 자리에서 시작하게 왼쪽부터 놓는다.
const ICONS = {
  yes: "M5 15l6 6L23 8",
  no: "M7 7l14 14M21 7L7 21",
  mic: "M14 4a4 4 0 0 1 4 4v5a4 4 0 0 1-8 0V8a4 4 0 0 1 4-4zM6 13.5a8 8 0 0 0 16 0M14 21.5V25",
  pen: "M5 23l1.2-5.2L18.6 5.4a2.4 2.4 0 0 1 3.4 0l.6.6a2.4 2.4 0 0 1 0 3.4L10.2 21.8z",
  sound: "M5 11v6h4l6 5V6l-6 5zM19 10a6 6 0 0 1 0 8",
  again: "M6 14a8 8 0 1 0 2.6-5.9M8 3.5v5h5",
  next: "M6 14h16M15 7l7 7-7 7",
};
const BOX = "flex w-full min-w-0 items-center gap-5 rounded-3xl px-[min(1.4rem,8%)] py-3 text-left";
const TALL = "min-h-[calc((100svh-12.1rem)/3)]";
const Round = ({ icon, className = "text-umber" }: { icon: keyof typeof ICONS; className?: string }) => (
  <span className={`grid aspect-square w-[min(110px,13svh,32%)] shrink-0 place-items-center rounded-full bg-white ${className}`}><svg width="56%" height="56%" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[icon]} /></svg></span>
);
const NAME = "min-w-0 flex-1 text-[max(19px,min(1.35rem,7vw))] leading-tight font-extrabold";
const NOTE = "mt-1 block text-[max(19px,min(.95rem,5vw))] font-normal";
// 노란 칸은 먼저 권하는 일, 진한 칸은 다른 길이다. onClick이 없으면 적은 것을 보내고 다음으로 간다.
function Tile({ icon, label, note, dark = false, on, onClick }: { icon: keyof typeof ICONS; label: string; note: string; dark?: boolean; on?: boolean; onClick?: () => void }) {
  const id = useId();
  return (
    <button type={onClick ? "button" : "submit"} aria-label={label} aria-describedby={id} aria-pressed={on} onClick={onClick} className={`${BOX} ${TALL} shadow-[0_2px_10px_rgb(84_80_69/.08)] aria-pressed:ring-4 aria-pressed:ring-wheat aria-pressed:ring-offset-4 ${dark ? "bg-bark text-white active:bg-umber" : "bg-sun text-ink active:bg-gold"}`}>
      <Round icon={icon} />
      <span className={NAME}>{label}<span id={id} className={NOTE}>{note}</span></span>
    </button>
  );
}
// 누르는 칸이 아니라 지금 무엇을 하는지, 무엇을 적었는지 보여주는 칸
const Panel = ({ icon, label, live = false, children }: { icon: keyof typeof ICONS; label: string; live?: boolean; children?: ReactNode }) => (
  <div className={`${BOX} ${TALL} bg-butter`}>
    <Round icon={icon} className={live ? "pulse text-coral" : "text-umber"} />
    <div className="min-w-0 flex-1"><p role="status" className={`text-[max(19px,min(1.1rem,6vw))] leading-tight font-extrabold ${live ? "text-coral" : "text-umber"}`}>{label}</p>{children}</div>
  </div>
);

type Form = { over65: boolean | null; nick: string; interests: string[]; relation: string[]; gu: string; speech: boolean };
const EMPTY: Form = { over65: null, nick: "", interests: [], relation: [], gu: "", speech: false };
const answers = (f: Form) => [f.over65 === null ? "" : f.over65 ? "만 65세 이상" : "아니요", f.nick.trim(), f.interests.join(", "), f.gu, f.relation.join(", ")];

// 한 번 시작하면 질문을 소리로 읽고, 저절로 듣고, 조용해지면 적은 뒤 다음 질문으로 간다. 적은 것은 마지막에 모아 보여주고 고치게 한다.
// 마이크를 쓸 수 없으면 직접 적거나 고른다.
// 가입 화면은 처음에 뜨지 않는다. 손님이 사람과 만나는 화면을 누르면 그 주소를 next로 들고 온다.
export default function Onboarding({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const asked = use(searchParams).next;
  const after = typeof asked === "string" && /^\/(?!\/)/.test(asked) && !asked.startsWith("/onboarding") ? asked : "/";
  const { users } = useMe();
  const [picking, setPicking] = useState("");
  const [step, setStep] = useState(0);
  const [f, setF] = useState(EMPTY);
  const [stop, setStop] = useState("");
  const [typing, setTyping] = useState(false);
  const [saying, setSaying] = useState(false);
  const [sorting, setSorting] = useState(false);
  const { busy, act } = useAction();
  const title = useRef<HTMLHeadingElement>(null);
  const box = useRef(EMPTY); // 말이 끝난 순간의 최신 답
  const now = useRef(0); // 지금 질문
  const heard = useRef(-1); // 듣고 있는 질문. 그만 들으면 -1이라 늦게 온 말을 버린다
  const missed = useRef(0);
  const fixing = useRef(false); // 마지막 화면에서 별명만 바꾸러 온 때
  useEffect(() => { if (step) title.current?.focus(); scrollTo(0, 0); }, [step]);
  useEffect(() => () => stopSound(), []);
  const set = (p: Partial<Form>) => { box.current = { ...box.current, ...p }; setF(box.current); setStop(""); };

  const ear = useRef({ start: () => {}, stop: () => {} });
  const say = (text: string, then?: () => void) => { setSaying(true); readAloud(text, () => { setSaying(false); then?.(); }); };
  const quiet = () => { stopSound(); setSaying(false); heard.current = -1; ear.current.stop(); };
  const listen = () => { stopSound(); setSaying(false); setTyping(false); heard.current = now.current; ear.current.start(); };
  const ask = (lead = "") => say(`${lead} ${ASKS[now.current].say}`.trim(), listen);
  // 단계마다 기록을 남겨서 휴대폰·브라우저 뒤로 가기가 '이전'처럼 한 단계씩 돌아가게 한다.
  const jump = (n: number) => { history.pushState({ step: n }, ""); now.current = n; missed.current = 0; setTyping(false); setStep(n); };
  const forward = (lead = "", byHand = false) => {
    const n = fixing.current ? LAST : now.current + 1;
    if (n === LAST) fixing.current = false;
    jump(n);
    setStop("");
    if (byHand) return setTyping(n < LAST);
    if (n === LAST) return say(`${lead} 다 적었어요. 맞는지 보시고, 또봄 들어가기를 눌러 주세요.`.trim());
    if (!answers(box.current)[n]) ask(lead);
  };
  // 알아듣지 못했을 때. 몇 번 다시 여쭙고, 그래도 안 되면 멈추고 버튼을 보여준다.
  const retry = (text: string) => {
    setStop(text);
    if (++missed.current < TRIES) say(text, listen);
    else { missed.current = 0; say(`${text} 버튼을 누르고 말씀하시거나, 직접 작성하셔도 돼요.`); }
  };

  // 나이 질문의 답. 누르면 바로 별명으로 간다. 여러 번 눌려도 한 번만 넘어간다.
  const old = (yes: boolean) => {
    if (now.current !== AGE) return;
    set({ over65: yes });
    if (!yes) return setStop(TOO_YOUNG);
    if (box.current.speech) return forward();
    // 아직 시작 전이면 말로 할지 직접 적을지 별명 화면에서 고른다. 적어 둔 별명이 있으면 바로 보여준다.
    jump(NICK);
    setTyping(!!box.current.nick);
  };

  const hear = async (said: string) => {
    const at = heard.current;
    if (at < 0 || at !== now.current) return;
    heard.current = -1;
    if (at === NICK) { const nick = nickOf(said); if (!nick) return retry(LOST[NICK]); set({ nick }); return forward(`${nick} 님, 반가워요.`); }
    if (at === PLACE) { const gu = regionOf(said); if (!gu) return retry(LOST[PLACE]); set({ gu }); return forward(`${gu}, 적어 두었어요.`); }
    setSorting(true);
    try {
      const { items } = await api<{ items: string[] | null }>("POST", "ai/sort", { kind: at === LIKES ? "likes" : "friend", text: said.slice(0, 1000) });
      if (at !== now.current) return;
      if (!items) return retry("지금은 말씀을 나눠 적지 못했어요. 다시 말씀해 주세요.");
      if (!items.length) return retry(LOST[at]);
      set(at === LIKES ? { interests: items } : { relation: items });
      forward(`${items.join(", ")}, 적어 두었어요.`);
    } catch (e) {
      if (at === now.current) setStop(message(e));
    } finally {
      setSorting(false);
    }
  };
  const speech = useDictation(hear, (text) => {
    if (heard.current < 0 || !text) return;
    // 아무 말씀이 없으면 다시 여쭙고, 마이크 문제면 멈춘다.
    if (text.startsWith("말씀을 듣지 못했어요")) { heard.current = -1; retry("말씀을 듣지 못했어요. 다시 말씀해 주세요."); } else setStop(text);
  }, { pause: step === LIKES ? LONG_PAUSE : PAUSE });
  useEffect(() => { ear.current = speech; });
  const speak = () => { missed.current = 0; setStop(""); listen(); };
  const begin = () => { set({ speech: true }); setTyping(false); missed.current = 0; ask(now.current === NICK ? "안녕하세요, 또봄이에요." : ""); };
  const type = () => { quiet(); setTyping(true); setStop(""); };
  const rename = () => { quiet(); fixing.current = true; jump(NICK); setStop(""); if (box.current.speech) ask(); else setTyping(true); };

  const halt = useRef(quiet);
  useEffect(() => { halt.current = quiet; });
  useEffect(() => {
    const pop = (e: PopStateEvent) => {
      const n = (e.state as { step?: number } | null)?.step ?? 0;
      halt.current();
      if (n === LAST) fixing.current = false;
      now.current = n; missed.current = 0;
      setSorting(false); setStop(""); setTyping(!box.current.speech && n < LAST && !!answers(box.current)[n]); setStep(n);
    };
    addEventListener("popstate", pop);
    return () => removeEventListener("popstate", pop);
  }, []);

  const answer = answers(f);
  const next = () => {
    if (step < LAST) {
      if (!answer[step]) return setStop(LOST[step]);
      return forward("", typing || !f.speech);
    }
    act(async () => {
      try {
        await api("POST", "members", { ...f, over65: f.over65 === true });
        markHere();
        location.assign(after);
      } catch (e) {
        const text = message(e);
        // 별명이 겹치면 별명만 다시 여쭙고 돌아온다.
        if (text.includes("별명")) { quiet(); fixing.current = true; jump(NICK); if (f.speech) say(text, listen); else setTyping(true); }
        setStop(text);
      }
    });
  };

  const q = ASKS[step];
  // 예시에서 여러 개를 고르는 칸. 말씀하셔서 새로 생긴 분류도 함께 보여준다.
  const several = (k: "interests" | "relation", list: string[], note: string, max = Infinity) => (
    <div key={k} className="flex flex-col gap-3">
      <p className="text-center">{note}</p>
      <div className={GRID}>{[...new Set([...list, ...f[k]])].map((t) => { const on = f[k].includes(t); return <Cell key={t} on={on} label={t} disabled={!on && f[k].length >= max} onClick={() => set({ [k]: on ? f[k].filter((x) => x !== t) : [...f[k], t] })} />; })}</div>
    </div>
  );
  const byHand = [
    null, // 나이는 늘 큰 칸으로 고른다
    <input key="n" id="nick" aria-label="별명" className="field text-center text-[1.2rem]" maxLength={10} placeholder="예: 해운대댁" value={f.nick} onChange={(e) => set({ nick: e.target.value })} />,
    several("interests", LIKE_EXAMPLES, "세 개까지 고르셔도 돼요.", 3),
    <select key="g" id="gu" aria-label="사는 시·군·구" className="field" value={f.gu} onChange={(e) => set({ gu: e.target.value })}><option value="">골라 주세요</option>{[...new Set([...GUS, ...(f.gu ? [f.gu] : [])])].map((g) => <option key={g}>{g}</option>)}</select>,
    several("relation", RELATIONS, "여러 개 고르셔도 돼요."),
  ];
  return (
    <>
      {step === LAST ? null : (
        <div className="head flex-row! items-center justify-center gap-3!">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/app-icon-192.png" alt="" width={56} height={56} className="rounded-full border-4 border-white" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="또봄" width={484} height={447} className="h-[3rem] w-auto" />
        </div>
      )}
      <form className={`page grow bg-white! ${step === LAST ? "" : "sheet"}`} onSubmit={(e) => { e.preventDefault(); if (!speech.on && !sorting && (step === LAST || !saying)) next(); }}>
        <p className="text-center font-bold text-soft">{step < LAST ? `질문 ${step + 1} / ${LAST}` : "마지막 확인"}</p>
        <h1 ref={title} tabIndex={-1} className="text-center text-balance outline-none!" style={{ boxShadow: "none" }}>{step < LAST ? q.title : "이렇게 적었어요"}</h1>
        {step < LAST ? (
          <>
            {step || after === "/" ? null : <p className="rounded-2xl bg-butter p-4 text-center font-bold">이웃과 만나려면 가입이 필요해요.</p>}
            <div className="flex flex-col gap-3">
              {step === AGE ? (
                <>
                  <Tile icon="yes" label="네" note="만 65세 이상이에요" on={f.over65 === true} onClick={() => old(true)} />
                  <Tile icon="no" label="아니요" note="만 65세가 안 됐어요" dark on={f.over65 === false} onClick={() => old(false)} />
                </>
              ) : !f.speech && !typing ? (
                <>
                  <Tile icon="mic" label="시작하기" note="말로 대답해요" onClick={begin} />
                  <Tile icon="pen" label="직접 작성할게요" note="글로 적어요" dark onClick={type} />
                </>
              ) : saying || speech.on ? (
                <>
                  <Panel icon={saying ? "sound" : "mic"} label={saying ? "여쭤보고 있어요" : "듣고 있어요"} live={!saying}>
                    <p className="mt-1 leading-snug">{(speech.on && speech.live) || <span className="text-soft">{q.hint}</span>}</p>
                  </Panel>
                  {saying ? <Tile icon="mic" label="바로 말하기" note="그만 듣고 대답해요" onClick={speak} /> : <Tile icon="yes" label="다 말했어요" note="다음으로 넘어가요" onClick={speech.stop} />}
                  <button type="button" className="btn plain" onClick={type}>직접 작성할게요</button>
                </>
              ) : sorting ? (
                <Panel icon="pen" label="말씀을 나눠 적고 있어요" />
              ) : typing ? (
                <>
                  <div className="rounded-3xl bg-butter p-5">{byHand[step]}</div>
                  <Tile icon="next" label="다음" note="다음 질문으로 가요" />
                  <Tile icon="mic" label="말로 할게요" note="말로 대답해요" dark onClick={f.speech ? speak : () => setTyping(false)} />
                </>
              ) : answer[step] ? (
                <>
                  <Panel icon="pen" label="이렇게 적었어요">
                    {step === LIKES || step === FRIEND ? <ul className="mt-2 flex flex-wrap gap-2">{(step === LIKES ? f.interests : f.relation).map((t) => <li key={t} className="rounded-full bg-bark px-4 py-1.5 font-bold text-white">{t}</li>)}</ul> : <p className="mt-1 text-[1.3rem] leading-tight font-extrabold break-all text-umber">{answer[step]}</p>}
                  </Panel>
                  <Tile icon="yes" label="맞아요" note="다음으로 넘어가요" />
                  <Tile icon="again" label="다시 말하기" note="처음부터 다시 말해요" dark onClick={speak} />
                  <button type="button" className="btn plain" onClick={type}>직접 고칠게요</button>
                </>
              ) : (
                <>
                  <Tile icon="mic" label="눌러서 말하기" note={q.hint} onClick={speak} />
                  <Tile icon="pen" label="직접 작성할게요" note="글로 적어요" dark onClick={type} />
                </>
              )}
            </div>
          </>
        ) : (
          <>
            <dl className="flex flex-col gap-3 rounded-3xl bg-butter p-5">
              {["나이", "별명", "좋아하는 것", "사는 곳", "만나고 싶은 친구"].map((k, i) => (
                <div key={k}><dt className="text-soft">{k}</dt><dd className="text-[1.1rem] font-extrabold break-all text-umber">{answer[i]}</dd></div>
              ))}
            </dl>
          </>
        )}
        <Problem text={stop} />
        <div className="mt-auto flex flex-col gap-2">
          {step === LAST ? <><button type="button" className="btn min-h-24! w-full bg-bark text-[max(19px,min(1.5rem,9vw))]! text-white active:bg-umber" disabled={busy} onClick={rename}>별명을 바꿀래요</button><button className="btn main mt-2 min-h-24! w-full text-[max(19px,min(1.5rem,9vw))]!" disabled={busy}>또봄 들어가기</button></> : null}
          {step && step < LAST && !sorting ? <button type="button" className="btn plain self-start" onClick={() => history.back()}>이전</button> : null}
          {step ? null : <Link className="btn plain self-start" href="/" onClick={markHere}>가입하지 않고 둘러보기</Link>}
        </div>
        {step === 0 && users.length ? (
          // 시연용 가상 회원. 첫 화면에 있던 회원 고르기를 여기로 옮겼다.
          <details className="text-soft">
            <summary className="flex min-h-12 cursor-pointer items-center font-bold">시연용: 가상 회원으로 보기</summary>
            <div className="flex flex-col gap-2 pt-2">
              <Problem text={picking} />
              {users.map((u) => <button key={u.id} type="button" className="btn line" onClick={() => api("POST", "demo/enter", { id: u.id }).then(markHere).then(() => location.assign(u.id === 9 ? "/admin" : after), (e) => setPicking(message(e)))}>{u.nick}</button>)}
              <Confirm label="시연 자료 처음으로 되돌리기" ask="시연 중 만든 이야기와 녹음이 모두 지워져요. 되돌릴까요?" yes="되돌릴게요" onYes={async () => { await api("POST", "demo/reset", {}); location.assign("/"); }} leaves />
            </div>
          </details>
        ) : null}
      </form>
    </>
  );
}
