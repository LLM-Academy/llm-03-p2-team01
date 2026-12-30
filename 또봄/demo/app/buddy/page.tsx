"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { HelpCard } from "@/components/buddy-note";
import { useMe } from "@/components/shell";
import { NOT_HEARD, useDictation } from "@/components/speech";
import { api, Listen, message, Problem, readAloud, stopSound, wakeVoice } from "@/components/ui";
import { BUDDY, GUEST_LIMIT, type Help, type Line } from "@/lib/options";

// 말씀을 마치신 것으로 보는 조용한 시간. 가정이며 실제 어르신과 맞춰 봐야 한다.
const PAUSE = 2000;
// 한 번에 보내는 글자 수. 인식기는 480자가 넘으면 스스로 마친다(components/speech.ts).
const [LONG, MAX] = [480, 500];

// 배경 그림(864×2472)과 봄이는 봄이가 좌우로 15도씩 기울어도 잘리지 않게 크기와 자리를 정한다. --d는 꽃의 지름, --t는 꽃 위쪽 끝의 자리다.
// 대화 칸 위에 남는 높이(100cqh)에 줄기까지(지름의 1.32배) 들어가게 하고, 자리가 좁으면 줄기만 대화 칸 뒤로 들어간다.
const SCENE = "[--d:clamp(var(--w)*.6,(100cqh-3.4rem)/1.32,var(--w)*.7)] [--t:max(min(3.4rem,100cqh-var(--d)),(100cqh-var(--d)*1.32)*.7)] top-[calc(var(--t)-var(--d)*1.128)] w-[calc(var(--d)*1.671)]";
// 배경 그림에서 봄이가 서는 자리. 줄기 밑동을 축으로 흔들린다(globals.css의 .rooted).
const FLOWER = "left-[7.64%] top-[22.53%] w-[84.84%] max-w-none origin-[48.2%_95.2%]";
// 말씀이 없으면 차례로 다시 말을 걸고, 끝까지 없으면 마이크를 끈다. TV 소리를 계속 듣거나 하루 횟수를 쓰지 않게 하려는 것이다. AI를 부르지 않는 정해진 말이다.
const NUDGES = [(says: string) => `다시 말씀드릴게요. ${says}`, () => "천천히 생각하셔도 돼요. 듣고 있을게요."];
const REST = "지금은 쉬고 계신가 봐요. 마이크를 끌게요. 또 이야기하고 싶으시면 다시 듣기를 눌러 주세요.";
const OFFER = "들려주신 말씀은 화면에서 인생 이야기에 남기기를 누르시면 정리해 드려요.";
const HELLO_WAIT = 500; // 화면이 바뀌고 나서 인사한다

// 이 화면에는 하단 메뉴가 없고, 왼쪽 위의 '뒤로'로 홈에 나간다(사용자가 2026-12-30에 요청). 화면을 내려도 같은 자리에 보인다.
// 대화 화면이 방문 기록에 남지 않게 홈으로 바꿔 넣어, 홈에서 휴대폰 뒤로 가기를 눌러도 다시 열리지 않는다.
const Back = () => (
  <div className="sticky top-3 z-20 -mb-4 h-0">
    <Link href="/" replace className="btn line -ml-2 gap-1.5! px-4! shadow-[0_2px_10px_rgb(42_38_32/.25)]">
      <svg width="26" height="26" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0"><path d="M17 5l-9 9 9 9" /></svg>뒤로
    </Link>
  </div>
);

// 들어오면 봄이가 먼저 소리로 인사한다. 봄이가 말을 마치면 마이크가 저절로 켜져 통화하듯 누르지 않고 말로만 주고받는다. 가장 최근에 주고받은 말만 보여준다.
// 대화는 이 화면에만 있다. 서버에 저장하지 않으며 화면을 나가면 지워진다. 회원이 인생 이야기에 남기기를 누르고 적은 글을 확인한 것만 저장한다.
export default function BuddyTalk() {
  const { me, guest, refresh } = useMe();
  // 손님은 회원 정보가 없어 동의를 저장하지 못한다. 이 화면에 있는 동안만 기억한다.
  const [agreed, setAgreed] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [help, setHelp] = useState<Help>(null);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState("");
  const [asking, setAsking] = useState(false);
  const [long, setLong] = useState(false);
  const [talking, setTalking] = useState(!me.admin); // 봄이가 소리로 말하는 중
  const quiet = useRef(0); // 말씀이 없어 다시 말을 건 횟수
  const [resting, setResting] = useState(false);
  const [redo, setRedo] = useState(false); // 마지막 말을 다시 말하는 중
  const replay = useRef(false); // 듣던 것을 멈추고 봄이의 말을 다시 들려주는 중
  const now = useRef<Line[]>([]);
  // 인생 이야기: 생각이나 살아온 이야기를 들려주시면 남길지 여쭤본다. 거절하시면 이 화면에서는 다시 여쭤보지 않는다.
  const [offer, setOffer] = useState(false);
  const [page, setPage] = useState<{ text: string; covered: string[] } | null>(null);
  const [writing, setWriting] = useState(false);
  const [bookError, setBookError] = useState("");
  const refused = useRef(false);
  const from = useRef(0); // 이미 책에 남긴 말 다음부터 옮긴다
  const hush = useRef(false); // 책에 남기는 동안 마이크에 들어온 말은 버린다
  const alive = useRef(true);
  const foot = useRef<HTMLDivElement>(null);
  const notice = useRef<HTMLDivElement>(null);
  // 주소로 바로 열거나 새로 고치면 화면을 누르기 전까지 브라우저가 소리를 막는다. 그때는 처음 누르실 때 인사한다.
  const [muted, setMuted] = useState(false);
  const tapped = useRef((e: MouseEvent) => {
    if ((e.target as Element).closest("a, button")) return;
    document.removeEventListener("click", tapped.current);
    setMuted(false);
    sayNow.current(BUDDY.hello);
  });
  const hello = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    alive.current = true;
    if (!me.admin) hello.current = setTimeout(() => {
      if (navigator.userActivation?.hasBeenActive ?? true) return sayNow.current(BUDDY.hello);
      setMuted(true);
      document.addEventListener("click", tapped.current);
    }, HELLO_WAIT);
    const tap = tapped.current;
    return () => { alive.current = false; clearTimeout(hello.current); document.removeEventListener("click", tap); stopSound(); };
  }, [me.admin]);
  // 읽는 사이에 동의나 도움 안내가 바뀔 수 있어, 다 읽었을 때의 최신 상태로 이어 간다.
  // 도움 전화를 보여줄 때는 전화하시는 말이 들어가지 않게 마이크를 저절로 켜지 않는다. '다시 듣기'를 누르셨을 때(asked)는 켠다.
  const next = useRef((asked: boolean) => { void asked; });
  const say = (text: string, asked = false) => { setTalking(true); readAloud(text, () => { setTalking(false); next.current(asked); }); };
  const sayNow = useRef(say);
  const says = lines.findLast((l) => !l.me)?.text ?? BUDDY.hello;
  const put = (l: Line[]) => { now.current = l; setLines(l); };

  const ask = async () => {
    setWaiting(true);
    setError("");
    try {
      const r = await api<{ text: string | null; help: Help; story: boolean }>("POST", "ai/buddy", guest ? { lines: now.current, agree: agreed } : { lines: now.current });
      if (!alive.current) return;
      if (r.help) setHelp(r.help);
      if (r.text) {
        put([...now.current, { me: false, text: r.text }]);
        const fresh = r.story && !refused.current && !offer;
        if (fresh) setOffer(true);
        // 봄이의 말이 질문으로 끝나게, 안내는 마지막 질문 앞에 넣어 읽는다
        say(fresh ? r.text.replace(/\s*([^.!?]*\?)?\s*$/, (_, q = "") => ` ${OFFER} ${q}`.trimEnd()) : r.text);
      } else setError(`지금은 ${BUDDY.name}가 쉬고 있어요. 조금 뒤에 다시 물어봐 주세요.`);
    } catch (e) {
      if (alive.current) setError(message(e));
    }
    if (alive.current) setWaiting(false);
  };
  const speech = useDictation((said) => {
    if (hush.current) return;
    // 다시 말하기는 새 말씀이 들어온 뒤에야 마지막 말과 그 대답을 바꾼다. 말씀을 못 들었으면 그대로 남는다.
    const before = redo ? now.current.slice(0, now.current.findLastIndex((l) => l.me)) : now.current;
    from.current = Math.min(from.current, before.length);
    quiet.current = 0;
    setLong(said.length >= LONG);
    put([...before, { me: true, text: said.slice(0, MAX) }]);
    ask();
  }, (text) => {
    if (hush.current) return;
    const again = replay.current;
    replay.current = false;
    const last = now.current.findLast((l) => !l.me)?.text ?? BUDDY.hello;
    if (again && text) say(last, true);
    else if (text !== NOT_HEARD) setError(text);
    else if (quiet.current < NUDGES.length) say(NUDGES[quiet.current++](last), true);
    else { setResting(true); readAloud(REST); }
  }, { typing: false, pause: PAUSE });
  // 새 말이나 칸이 화면 아래로 잘리지 않게 따라 내려간다.
  useEffect(() => { if (asking || page) notice.current?.scrollIntoView({ block: "start" }); else if (lines.length || error || speech.on) foot.current?.scrollIntoView({ block: "end" }); }, [lines, waiting, error, asking, page, offer, speech.on]);
  const listen = (again = false) => {
    hush.current = false;
    setRedo(again);
    setTalking(false);
    setError("");
    setLong(false);
    // 아이폰은 누를 때 소리를 한 번 열어 두어야 나중에 대답을 읽을 수 있다.
    wakeVoice();
    speech.start();
  };
  // 처음 한 번 AI로 보내는 것과 음성 인식에 함께 동의를 받는다. 누구나 들어올 수 있으므로 손님에게는 발표용 데모에서도 받는다.
  const go = () => {
    // 인사가 마이크로 들어가거나 안내를 읽는 데 방해되지 않게 멈춘다.
    clearTimeout(hello.current);
    stopSound();
    setTalking(false);
    if (guest ? agreed : me.talk && me.speech) listen(); else { setError(""); setAsking(true); }
  };
  useEffect(() => { next.current = (asked) => { if (asked || !help) go(); }; });
  // 봄이의 말을 다시 듣는다. 마이크가 켜져 있으면 끄고 들려준 뒤 다시 켠다.
  const hear = () => {
    clearTimeout(hello.current);
    document.removeEventListener("click", tapped.current);
    setMuted(false);
    quiet.current = 0;
    setResting(false);
    if (speech.on) { replay.current = true; speech.stop(); } else say(says, true);
  };
  const agree = () => {
    setAsking(false);
    listen();
    if (guest) setAgreed(true);
    else api("POST", "me/talk", { on: true, speech: true }).then(refresh, (e) => setError(message(e)));
  };

  const pause = () => { hush.current = true; clearTimeout(hello.current); stopSound(); setTalking(false); if (speech.on) speech.stop(); };
  const write = async () => {
    pause();
    wakeVoice();
    setBookError("");
    setWriting(true);
    try {
      const { draft } = await api<{ draft: { text: string; covered: string[] } | null }>("POST", "ai/book", { lines: now.current.slice(from.current) });
      if (!alive.current) return;
      if (draft) setPage(draft); else setBookError("지금은 글로 옮기지 못했어요. 조금 뒤에 다시 눌러 주세요.");
    } catch (e) {
      if (alive.current) setBookError(message(e));
    }
    if (alive.current) setWriting(false);
  };
  // 책에 남기거나 그만두면 봄이가 한마디 하고 대화를 이어 간다.
  const resume = (text: string) => { setPage(null); setOffer(false); setBookError(""); say(text, true); };
  const keep = async () => {
    setWriting(true);
    setBookError("");
    try {
      await api("POST", "book", page!);
      if (!alive.current) return;
      from.current = now.current.length;
      resume("인생 이야기에 남겼어요. 설정에 있는 나의 인생 이야기에서 다시 보실 수 있어요. 또 들려주세요.");
    } catch (e) {
      if (alive.current) setBookError(message(e));
    }
    if (alive.current) setWriting(false);
  };
  const refuse = () => { refused.current = true; pause(); resume("알겠어요. 남기지 않을게요. 편하게 이야기해 주세요."); };

  if (me.admin) return <div className="page"><Back /><h1 className="pt-20">{BUDDY.name}와 이야기하기</h1><p>회원 계정에서 쓸 수 있어요.</p></div>;
  const said = lines.findLast((l) => l.me)?.text;
  const retry = !!error && !!lines.at(-1)?.me;
  return (
    <div className="page relative isolate grow gap-4! overflow-clip bg-[#7d9c48] pt-0! pb-[calc(1rem+env(safe-area-inset-bottom))]! [--w:min(100vw,30rem)]">
      <h1 className="sr-only">{BUDDY.name}와 이야기하기</h1>
      <Back />
      <div className="relative -z-10 -mx-5 min-h-[calc(var(--w)*.64)] grow" aria-hidden="true">
        {/* 늘어나는 칸을 바로 재면 크롬에서 높이가 0으로 나와, 그 안을 채운 칸으로 잰다 */}
        <div className="@container-size absolute inset-0">
          <div className={`absolute left-1/2 -translate-x-1/2 ${SCENE}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/character/bomi-scene.webp" alt="" width={864} height={2472} className="w-full max-w-none" />
            {/* 안내가 길어 그림보다 화면이 길어지면 뒤집은 그림을 이어 붙여 풀밭이 끊기지 않게 한다 */}
            <div className="absolute inset-x-0 top-full aspect-[864/2472] -scale-y-100 bg-[url(/character/bomi-scene.webp)] bg-cover" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/character/bomi-flower.webp" alt="" width={816} height={816} className={`rooted absolute ${FLOWER}`} />
          </div>
        </div>
      </div>
      {help ? <HelpCard help={help} /> : null}
      {asking ? (
        // 제목부터 읽으시도록 '뒤로' 바로 아래에 맞춘다
        <div ref={notice} className="card scroll-mt-[calc(var(--tall)+1.5rem)] gap-3! p-4! leading-snug">
          <h2>이야기하기 전에 알려 드려요</h2>
          <p>봄이가 말을 마치면 마이크가 저절로 켜져요.</p>
          <p>나누신 말씀은 AI 회사(미국 구글)에 보내져요. 구글이 한동안 보관하고, 서비스를 고치는 데 쓰거나 사람이 읽어 볼 수 있어요. 이름, 전화번호, 주소는 말씀하지 마세요. 또봄에는 {guest ? "" : "‘인생 이야기에 남기기’를 누르신 이야기만 남고, 나머지는 "}남기지 않아요.</p>
          <p>말씀을 글로 바꾸는 동안 목소리가 구글이나 애플 같은 브라우저 회사의 서버로 보내져요.</p>
          {guest ? <p>가입하지 않으면 하루 {GUEST_LIMIT.each}번까지 이야기할 수 있어요.</p> : null}
          <button className="btn main" onClick={agree}>동의하고 이야기하기</button>
          <button className="btn line" onClick={() => setAsking(false)}>다음에 할게요</button>
        </div>
      ) : page ? (
        <div ref={notice} className="card scroll-mt-[calc(var(--tall)+1.5rem)]">
          <p className="font-bold text-umber">{BUDDY.name}가 이렇게 적었어요. 아직 남기지 않았어요.</p>
          <Listen text={page.text} auto={300} />
          <p className="whitespace-pre-line">{page.text}</p>
          <p className="text-soft">남겨도 자녀에게 바로 보이지 않아요.</p>
          <Problem text={bookError} />
          <button className="btn main" disabled={writing} onClick={keep}>이대로 남기기</button>
          <button className="btn line" disabled={writing} onClick={refuse}>남기지 않기</button>
        </div>
      ) : writing ? <p role="status" className="card flex-row! items-center gap-3! text-[1.2rem] font-bold"><span className="pulse size-4 shrink-0 rounded-full bg-bark" />{BUDDY.name}가 이야기를 적고 있어요</p> : (
        // 대화 칸. 풀밭이 살짝 비치는 연노란 바탕에 봄이의 말과 내 말을 함께 놓는다. 듣는 동안에도 봄이가 물은 말이 그대로 보인다.
        <section aria-label="대화" className="flex flex-col gap-2 rounded-3xl border-3 border-sun bg-butter/94 px-5 pt-2 pb-4 shadow-[0_4px_14px_rgb(42_38_32/.25)]">
          <div className="flex flex-wrap items-center justify-between gap-x-3">
            <p className="font-bold text-umber">AI 말동무 {BUDDY.name}</p>
            {waiting || speech.live ? null : (
              <button className="btn flex-col gap-0! px-1! py-1! text-[.95rem] leading-tight text-umber" onClick={hear}>
                <svg width="30" height="30" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d="M4 11h5l6-5v16l-6-5H4z" fill="currentColor" /><path d="M19 10.5a5 5 0 0 1 0 7M22 7a10 10 0 0 1 0 14" /></svg>
                다시 듣기
              </button>
            )}
          </div>
          {waiting ? <p role="status" className="flex items-center gap-3 text-[1.2rem] font-bold"><span className="pulse size-4 shrink-0 rounded-full bg-bark" />{BUDDY.name}가 생각하고 있어요</p> : <p className="text-[1.2rem] leading-snug font-bold">{says}</p>}
          {said || speech.live ? (
            <div className="flex flex-col gap-2 border-t-2 border-sun pt-3">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                <p className="font-bold text-umber">내 말씀</p>
                {/* 잘못 알아들은 말을 고친다. 이미 듣고 있으면 다음 말씀이 마지막 말을 대신한다. */}
                {waiting || speech.live || (speech.on && redo) ? null : <button className="btn line w-auto!" onClick={() => { if (speech.on) setRedo(true); else listen(true); }}>다시 말하기</button>}
              </div>
              <p>{speech.live || said}</p>
            </div>
          ) : null}
          {long && !speech.on ? <p role="status" className="rounded-xl bg-white px-4 py-3">말씀이 길어 여기까지만 전했어요. 나머지는 이어서 말씀해 주세요.</p> : null}
          {error ? <div className="rounded-xl bg-white"><Problem text={error} /></div> : null}
          {guest && error.includes("가입") ? <Link className="btn line" href="/onboarding?next=/buddy">가입하기</Link> : null}
          {offer && !waiting && !speech.live ? (
            <div className="flex flex-col gap-3 rounded-2xl bg-white p-4">
              <p className="font-bold">들려주신 말씀을 ‘나의 인생 이야기’에 남길까요?</p>
              <Problem text={bookError} />
              <button className="btn main" onClick={write}>인생 이야기에 남기기</button>
              <button className="btn line" onClick={refuse}>괜찮아요</button>
            </div>
          ) : null}
          {speech.on ? (
            <>
              <p role="status" className="flex items-center gap-3 border-t-2 border-sun pt-3 text-[1.2rem] font-extrabold text-coral"><span className="pulse size-4 shrink-0 rounded-full bg-coral" />{!speech.ready ? "마이크를 켜고 있어요" : redo ? "다시 말씀하세요" : "지금 말씀하세요"}</p>
              {speech.live ? <button className="btn main border-2 border-bark" onClick={speech.stop}>다 말했어요</button> : null}
            </>
          ) : muted ? <p role="status" className="border-t-2 border-sun pt-3 font-bold">화면을 한 번 누르시면 {BUDDY.name}가 인사해요.</p>
            : waiting || talking ? null : retry ? <button className="btn main border-2 border-bark" onClick={ask}>다시 물어보기</button>
            : <p role="status" className="border-t-2 border-sun pt-3 font-bold">{resting ? REST : `이어서 이야기하시려면 ‘다시 듣기’를 눌러 주세요.`}</p>}
        </section>
      )}
      <div ref={foot} className="-mt-4 scroll-mb-8" />
    </div>
  );
}
