"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Buddy from "@/components/buddy";
import { HelpCard } from "@/components/buddy-note";
import { useMe } from "@/components/shell";
import { useDictation } from "@/components/speech";
import { api, Listen, message, Problem, readAloud, stopSound } from "@/components/ui";
import { BUDDY, GUEST_LIMIT, type Help, type Line } from "@/lib/options";

// 말씀을 마치신 것으로 보는 조용한 시간. 가정이며 실제 어르신과 맞춰 봐야 한다.
const PAUSE = 6000;
// 한 번에 보내는 글자 수. 인식기는 480자가 넘으면 스스로 마친다(components/speech.ts).
const [LONG, MAX] = [480, 500];

// 봄이의 말: 왼쪽에 봄이 그림과 듣기 버튼, 오른쪽에 말풍선
const ROW = "flex w-full flex-wrap items-start gap-2";
const SAYS = "min-w-[min(8.5rem,100%)] flex-1 rounded-3xl rounded-tl-sm bg-white p-4"; // 큰 글자에서는 그림 아래로 내려간다
const FACE = "w-[min(3.5rem,20vw)]";

// 말로만 주고받는다. 눌러서 말하면 봄이가 글과 소리로 대답한다.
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
  useEffect(() => { alive.current = true; return () => { alive.current = false; stopSound(); }; }, []);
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
  const go = () => { if (guest ? agreed || me.idOff : me.talk && me.speech) listen(); else { setError(""); setAsking(true); } };
  const agree = () => {
    setAsking(false);
    listen();
    if (guest) setAgreed(true);
    else api("POST", "me/talk", { on: true, speech: true }).then(refresh, (e) => setError(message(e)));
  };

  if (me.admin) return <div className="page"><h1>{BUDDY.name}와 이야기하기</h1><p>회원 계정에서 쓸 수 있어요.</p></div>;
  const last = lines.findLastIndex((l) => l.me);
  const retry = !!error && !!lines.at(-1)?.me;
  return (
    <div className="page grow">
      <div className="flex flex-col items-center text-center">
        <h1>{BUDDY.name}와 이야기하기</h1>
        <p className="text-soft">{BUDDY.name}는 사람이 아니라 AI예요. 화면을 나가면 나눈 이야기를 기억하지 못해요.</p>
      </div>
      <ol className="flex flex-col gap-4">
        {[{ me: false, text: BUDDY.hello }, ...lines].map((l, i) => l.me ? (
          <li key={i} className="flex max-w-[92%] flex-col items-end gap-2 self-end">
            <div className="rounded-3xl rounded-tr-sm bg-bark p-4 text-white"><span className="sr-only">나</span><p>{l.text}</p></div>
            {/* 잘못 알아들은 말을 고친다. 맨 위에 봄이의 인사가 하나 더 있어 번호가 하나 밀린다. */}
            {i === last + 1 && !waiting && !speech.on && !asking ? <button className="btn line w-auto!" onClick={() => listen(true)}>다시 말하기</button> : null}
          </li>
        ) : (
          <li key={i} className={ROW}>
            {/* 듣는 동안에는 봄이의 목소리가 마이크로 들어가지 않게 듣기를 막는다. */}
            <div className="flex flex-col items-center gap-1"><Buddy className={FACE} /><div inert={speech.on} className={speech.on ? "opacity-50" : ""}><Listen speaker text={l.text} /></div></div>
            <div className={`${SAYS} text-[1.1rem]`}><span className="sr-only">{BUDDY.name}</span><p>{l.text}</p></div>
          </li>
        ))}
        {waiting ? <li role="status" className={ROW}><Buddy className={FACE} /><p className={`flex items-center gap-3 font-bold ${SAYS}`}><span className="pulse size-4 shrink-0 rounded-full bg-bark" />{BUDDY.name}가 생각하고 있어요</p></li> : null}
      </ol>
      {help ? (
        <HelpCard help={help} />
      ) : null}
      {long && !speech.on ? <p role="status" className="rounded-xl bg-cream px-4 py-3">말씀이 길어 여기까지만 전했어요. 나머지는 이어서 말씀해 주세요.</p> : null}
      <Problem text={error} />
      {guest && error.includes("가입") ? <Link className="btn line" href="/onboarding?next=/buddy">가입하기</Link> : null}
      {speech.on ? (
        <div className="card">
          <p role="status" className="flex items-center justify-center gap-3 text-[1.2rem] font-extrabold text-coral"><span className="pulse size-4 rounded-full bg-coral" />{speech.ready ? "지금 말씀하세요" : "마이크를 켜고 있어요"}</p>
          <p className="min-h-16 rounded-xl bg-cream px-4 py-3">{speech.live || <span className="text-soft">천천히 말씀하세요.</span>}</p>
          <p className="text-center text-soft">말씀을 마치고 잠시 계시면 {BUDDY.name}가 대답해요.</p>
          <button className="btn main" onClick={speech.stop}>다 말했어요</button>
        </div>
      ) : asking ? (
        <div className="card">
          <h2>이야기하기 전에 알려 드려요</h2>
          <p>나누신 말씀은 AI 회사(미국 구글)에 보내져요. 구글이 한동안 보관하고, 서비스를 고치는 데 쓰거나 사람이 읽어 볼 수 있어요. 이름, 전화번호, 주소는 말씀하지 마세요. 또봄에는 남기지 않아요.</p>
          <p>말씀을 글로 바꾸는 동안 목소리가 구글이나 애플 같은 브라우저 회사의 서버로 보내져요.</p>
          {guest ? <p>가입하지 않으면 하루 {GUEST_LIMIT.each}번까지 이야기할 수 있어요.</p> : null}
          <button className="btn main" onClick={agree}>동의하고 이야기하기</button>
          <button className="btn line" onClick={() => setAsking(false)}>다음에 할게요</button>
        </div>
      ) : waiting ? null : (
        <button className="btn main min-h-20! text-[1.2rem]" onClick={retry ? ask : go}>
          {retry ? "다시 물어보기" : (
            <>
              <svg width="32" height="32" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><rect x="9" y="3" width="8" height="13" rx="4" fill="currentColor" /><path d="M5 12a8 8 0 0 0 16 0M13 20v3" /></svg>
              눌러서 말하기
            </>
          )}
        </button>
      )}
      <div ref={foot} className="scroll-mb-32" />
    </div>
  );
}
