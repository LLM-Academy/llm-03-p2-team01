"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { HelpCard } from "@/components/buddy-note";
import { Pinned } from "@/components/pinned";
import { useMe } from "@/components/shell";
import { useDictation } from "@/components/speech";
import { api, Listen, message, Problem, readAloud, stopSound } from "@/components/ui";
import { BUDDY, GUEST_LIMIT, type Help, type Line } from "@/lib/options";

// 말씀을 마치신 것으로 보는 조용한 시간. 가정이며 실제 어르신과 맞춰 봐야 한다.
const PAUSE = 6000;
// 한 번에 보내는 글자 수. 인식기는 480자가 넘으면 스스로 마친다(components/speech.ts).
const [LONG, MAX] = [480, 500];

// 배경 그림은 화면 너비(--w)에 맞춘다. 꽃은 그림 너비의 33~93% 높이에 있다. --h는 대화 칸이 시작하는 높이이고, 꽃잎 아래 끝이 여기에 온다.
// 28.5rem은 첫인사 칸, 말하기 버튼, 하단 메뉴의 높이다. 낮은 화면에서는 하늘을 잘라 꽃을 위로 올린다.
const SCENE = "[--w:min(100vw,30rem)] [--h:clamp(10.5rem,calc(100svh-28.5rem),calc(var(--w)*.93))]";
// 말하기 버튼 자리의 흰 바탕을 노란색으로 바꾼다(components/pinned.tsx).
const YELLOW = "[&>.sticky]:border-0! [&>.sticky]:bg-transparent! [&>.sticky]:bg-[linear-gradient(transparent,var(--color-honey)_1.5rem)]! [&>.sticky]:pt-6! [&>.sticky]:shadow-none!";
const HELLO_WAIT = 500; // 화면이 바뀌고 나서 인사한다

// 들어오면 봄이가 먼저 소리로 인사한다. 말로만 주고받으며, 눌러서 말하면 봄이가 글과 소리로 대답한다. 가장 최근에 주고받은 말만 보여준다.
// 대화는 이 화면에만 있다. 서버에 저장하지 않으며 화면을 나가면 지워진다.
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
  const redo = useRef(false);
  const now = useRef<Line[]>([]);
  const alive = useRef(true);
  const foot = useRef<HTMLDivElement>(null);
  const hello = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    alive.current = true;
    if (!me.admin) hello.current = setTimeout(() => readAloud(BUDDY.hello), HELLO_WAIT);
    return () => { alive.current = false; clearTimeout(hello.current); stopSound(); };
  }, [me.admin]);
  const put = (l: Line[]) => { now.current = l; setLines(l); };

  const ask = async () => {
    setWaiting(true);
    setError("");
    try {
      const r = await api<{ text: string | null; help: Help }>("POST", "ai/buddy", guest ? { lines: now.current, agree: agreed } : { lines: now.current });
      if (!alive.current) return;
      if (r.help) setHelp(r.help);
      if (r.text) {
        put([...now.current, { me: false, text: r.text }]);
        readAloud(r.text);
      } else setError(`지금은 ${BUDDY.name}가 쉬고 있어요. 조금 뒤에 다시 물어봐 주세요.`);
    } catch (e) {
      if (alive.current) setError(message(e));
    }
    if (alive.current) setWaiting(false);
  };
  const speech = useDictation((said) => {
    // 다시 말하기는 새 말씀이 들어온 뒤에야 마지막 말과 그 대답을 바꾼다. 말씀을 못 들었으면 그대로 남는다.
    const before = redo.current ? now.current.slice(0, now.current.findLastIndex((l) => l.me)) : now.current;
    setLong(said.length >= LONG);
    put([...before, { me: true, text: said.slice(0, MAX) }]);
    ask();
  }, setError, { typing: false, pause: PAUSE });
  // 새 말이나 칸이 하단 메뉴에 가리지 않게 따라 내려간다.
  useEffect(() => { if (lines.length || error || asking || speech.on) foot.current?.scrollIntoView({ block: "end" }); }, [lines, waiting, error, asking, speech.on]);
  const listen = (again = false) => {
    redo.current = again;
    setError("");
    setLong(false);
    // 아이폰은 누를 때 소리를 한 번 열어 두어야 나중에 대답을 읽을 수 있다.
    readAloud(" ");
    stopSound();
    speech.start();
  };
  // 처음 한 번 AI로 보내는 것과 음성 인식에 함께 동의를 받는다.
  const go = () => {
    // 인사가 마이크로 들어가거나 안내를 읽는 데 방해되지 않게 멈춘다.
    clearTimeout(hello.current);
    stopSound();
    if (guest ? agreed || me.idOff : me.talk && me.speech) listen(); else { setError(""); setAsking(true); }
  };
  const agree = () => {
    setAsking(false);
    listen();
    if (guest) setAgreed(true);
    else api("POST", "me/talk", { on: true, speech: true }).then(refresh, (e) => setError(message(e)));
  };

  if (me.admin) return <div className="page"><h1>{BUDDY.name}와 이야기하기</h1><p>회원 계정에서 쓸 수 있어요.</p></div>;
  const said = lines.findLast((l) => l.me)?.text;
  const says = lines.findLast((l) => !l.me)?.text ?? BUDDY.hello;
  const retry = !!error && !!lines.at(-1)?.me;
  return (
    <div className={`page relative isolate grow gap-4! overflow-x-clip bg-honey py-0! ${SCENE} ${YELLOW}`}>
      {/* 그림 아래쪽은 노란 바탕으로 이어진다 */}
      <div className="absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/character/bomi-scene.webp" alt="" width={864} height={1152} className="absolute top-[calc(var(--h)-var(--w)*.93)] left-0 w-full mask-[linear-gradient(#000_75%,transparent)]" />
      </div>
      <h1 className="sr-only">{BUDDY.name}와 이야기하기</h1>
      <div className="h-(--h) shrink-0" />
      {/* 대화 칸. 풀밭이 살짝 비치는 연노란 바탕에 봄이의 말과 내 말을 함께 놓는다. 듣는 동안에도 봄이가 물은 말이 그대로 보인다. */}
      {asking ? null : <section aria-label="대화" className="flex flex-col gap-2 rounded-3xl border-3 border-sun bg-butter/94 px-5 pt-2 pb-4 shadow-[0_4px_14px_rgb(42_38_32/.25)]">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <p className="font-bold text-umber">AI 말동무 {BUDDY.name}</p>
          {/* 듣는 동안에는 봄이의 목소리가 마이크로 들어가지 않게 듣기를 막는다. */}
          {waiting ? null : <div inert={speech.on} className={speech.on ? "opacity-50" : ""}><Listen speaker text={says} /></div>}
        </div>
        {waiting ? <p role="status" className="flex items-center gap-3 text-[1.2rem] font-bold"><span className="pulse size-4 shrink-0 rounded-full bg-bark" />{BUDDY.name}가 생각하고 있어요</p> : <p className="text-[1.2rem] leading-snug font-bold">{says}</p>}
        {speech.on || said ? (
          <div className="flex flex-col gap-2 border-t-2 border-sun pt-3">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <p className="font-bold text-umber">내 말씀</p>
              {/* 잘못 알아들은 말을 고친다. */}
              {speech.on || waiting ? null : <button className="btn line w-auto!" onClick={() => listen(true)}>다시 말하기</button>}
            </div>
            <p>{speech.on ? speech.live || `천천히 말씀하세요. 말씀을 마치고 잠시 계시면 ${BUDDY.name}가 대답해요.` : said}</p>
          </div>
        ) : <p className="border-t-2 border-sun pt-3">{BUDDY.name}는 사람이 아니라 AI예요. 화면을 나가면 나눈 이야기를 기억하지 못해요.</p>}
      </section>}
      {help ? <HelpCard help={help} /> : null}
      {long && !speech.on ? <p role="status" className="rounded-xl bg-cream px-4 py-3">말씀이 길어 여기까지만 전했어요. 나머지는 이어서 말씀해 주세요.</p> : null}
      {error ? <div className="rounded-xl bg-white"><Problem text={error} /></div> : null}
      {guest && error.includes("가입") ? <Link className="btn line" href="/onboarding?next=/buddy">가입하기</Link> : null}
      {asking ? (
        <div className="card mb-6">
          <h2>이야기하기 전에 알려 드려요</h2>
          <p>나누신 말씀은 AI 회사(미국 구글)에 보내져요. 구글이 한동안 보관하고, 서비스를 고치는 데 쓰거나 사람이 읽어 볼 수 있어요. 이름, 전화번호, 주소는 말씀하지 마세요. 또봄에는 남기지 않아요.</p>
          <p>말씀을 글로 바꾸는 동안 목소리가 구글이나 애플 같은 브라우저 회사의 서버로 보내져요.</p>
          {guest ? <p>가입하지 않으면 하루 {GUEST_LIMIT.each}번까지 이야기할 수 있어요.</p> : null}
          <button className="btn main" onClick={agree}>동의하고 이야기하기</button>
          <button className="btn line" onClick={() => setAsking(false)}>다음에 할게요</button>
        </div>
      ) : waiting ? null : (
        <Pinned>
          {speech.on ? (
            <>
              <p role="status" className="mb-2 flex items-center justify-center gap-3 text-[1.2rem] font-extrabold text-coral"><span className="pulse size-4 rounded-full bg-coral" />{speech.ready ? "지금 말씀하세요" : "마이크를 켜고 있어요"}</p>
              <button className="btn main w-full border-2 border-bark" onClick={speech.stop}>다 말했어요</button>
            </>
          ) : (
            <button className="btn main min-h-20! w-full border-2 border-bark text-[1.2rem]" onClick={retry ? ask : go}>
              {retry ? "다시 물어보기" : (
                <>
                  <svg width="32" height="32" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><rect x="9" y="3" width="8" height="13" rx="4" fill="currentColor" /><path d="M5 12a8 8 0 0 0 16 0M13 20v3" /></svg>
                  눌러서 말하기
                </>
              )}
            </button>
          )}
        </Pinned>
      )}
      <div ref={foot} className="-mt-4 scroll-mb-32" />
    </div>
  );
}
