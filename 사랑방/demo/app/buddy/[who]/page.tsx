"use client";
import { notFound, useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import BuddyLive from "@/components/buddy-live";
import BuddyPick from "@/components/buddy-pick";
import { OpenNote, useMe } from "@/components/shell";
import { useDictation } from "@/components/speech";
import { api, message, Problem, readAloud, stopSound } from "@/components/ui";
import { BUDDIES, BUDDY_IDS, isBuddy, KINDS, type BuddyId, type Help, type Line } from "@/lib/options";

const HELP = (name: string) => ({
  "109": { title: "혼자 견디지 않으셔도 돼요", text: "24시간 언제든 이야기를 들어 드리는 상담전화예요.", call: "109에 전화하기" },
  "119": { title: "몸이 갑자기 안 좋으세요?", text: `${name}는 119를 대신 부를 수 없어요. 급하시면 바로 전화하세요.`, call: "119에 전화하기" },
});

// 말씀을 마치신 것으로 보는 조용한 시간. 가정이며 실제 어르신과 맞춰 봐야 한다.
const PAUSE = 4000;

// 말로만 주고받는다. 눌러서 말하면 고른 AI가 글과 소리로 대답한다.
// 대화는 이 화면에만 있다. 서버에 저장하지 않으며 화면을 나가면 지워진다.
function BuddyTalk({ who }: { who: BuddyId }) {
  const { me, refresh } = useMe();
  const buddy = BUDDIES[who];
  const [lines, setLines] = useState<Line[]>([]);
  const [help, setHelp] = useState<Help>(null);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState("");
  const [asking, setAsking] = useState(false);
  const now = useRef<Line[]>([]);
  const alive = useRef(true);
  const foot = useRef<HTMLDivElement>(null);
  useEffect(() => { alive.current = true; return () => { alive.current = false; stopSound(); }; }, []);
  const put = (l: Line[]) => { now.current = l; setLines(l); };

  const ask = async () => {
    setWaiting(true);
    setError("");
    try {
      const r = await api<{ text: string | null; help: Help }>("POST", "ai/buddy", { who, lines: now.current });
      if (!alive.current) return;
      if (r.help) setHelp(r.help);
      if (r.text) {
        put([...now.current, { me: false, text: r.text }]);
        readAloud(r.text, buddy.pitch);
      } else setError(`지금은 ${buddy.name}가 쉬고 있어요. 조금 뒤에 다시 물어봐 주세요.`);
    } catch (e) {
      if (alive.current) setError(message(e));
    }
    if (alive.current) setWaiting(false);
  };
  const speech = useDictation((said) => { put([...now.current, { me: true, text: said.slice(0, 500) }]); ask(); }, setError, { typing: false, pause: PAUSE });
  // 새 말이나 칸이 하단 메뉴에 가리지 않게 따라 내려간다.
  useEffect(() => { if (lines.length || error || asking || speech.on) foot.current?.scrollIntoView({ block: "end" }); }, [lines, waiting, error, asking, speech.on]);
  const listen = () => {
    setError("");
    // 아이폰은 누를 때 소리를 한 번 열어 두어야 나중에 대답을 읽을 수 있다.
    readAloud(" ");
    stopSound();
    speech.start();
  };
  // 처음 한 번 AI로 보내는 것과 음성 인식에 함께 동의를 받는다.
  const go = () => { if (me.talk && me.speech) listen(); else { setError(""); setAsking(true); } };
  const agree = () => {
    setAsking(false);
    listen();
    api("POST", "me/talk", { on: true, speech: true }).then(refresh, (e) => setError(message(e)));
  };

  if (me.admin) return <div className="page"><h1>{buddy.name}와 이야기하기</h1><p>회원 계정에서 쓸 수 있어요.</p></div>;
  const retry = !!error && !!lines.at(-1)?.me;
  return (
    <div className="page grow gap-4!">
      {/* 얼굴은 대화하는 동안 위에 크게 떠 있다. 글자를 크게 키우거나 화면이 낮으면 말하기 버튼이 가리지 않게 작아진다. 동의 안내와 도움 전화가 나오면 가리지 않게 띄우지 않는다. 힘든 말씀 위에 웃는 얼굴이 떠 있지 않게 하려는 뜻도 있다. */}
      <div className={`${asking || help ? "" : "sticky top-0 z-[5]"} -mx-5 -mt-6 flex flex-col items-center bg-cream px-5 pt-2 pb-3`}>
        <BuddyLive id={who} mood={speech.on ? "listen" : waiting ? "think" : "idle"} className="w-[clamp(110px,calc(100svh-24rem),min(300px,80vw))]" />
        <h1 className="relative -mt-[18px] max-w-full rounded-full border-4 border-white bg-bark px-4 py-1 text-center text-[max(19px,min(1.2rem,6vw))]! text-white!">{buddy.name}</h1>
      </div>
      <p className="-mt-3 text-center text-soft">{buddy.name}는 사람이 아니라 AI예요.</p>
      <OpenNote />
      <ol className="flex flex-col gap-4">
        {[{ me: false, text: buddy.hello }, ...lines].map((l, i) => (
          <li key={i} className={`max-w-[92%] rounded-3xl p-4 ${l.me ? "self-end bg-bark text-white" : "self-start bg-white text-[1.1rem]"}`}><span className="sr-only">{l.me ? "나" : buddy.name}</span><p>{l.text}</p></li>
        ))}
        {waiting ? <li role="status" className="flex items-center gap-3 self-start rounded-3xl bg-white p-4 font-bold"><span className="pulse size-4 rounded-full bg-bark" />{buddy.name}가 생각하고 있어요</li> : null}
      </ol>
      {help ? (
        <section role="alert" className="flex flex-col gap-3 rounded-3xl bg-coral p-5 text-white">
          <h2>{HELP(buddy.name)[help].title}</h2><p>{HELP(buddy.name)[help].text}</p>
          <a className="btn bg-white text-coral" href={`tel:${help}`}>{HELP(buddy.name)[help].call}</a>
        </section>
      ) : null}
      <Problem text={error} />
      {speech.on ? (
        <div className="card">
          <p role="status" className="flex items-center justify-center gap-3 text-[1.2rem] font-extrabold text-coral"><span className="pulse size-4 rounded-full bg-coral" />듣고 있어요</p>
          <p className="min-h-16 rounded-xl bg-cream px-4 py-3">{speech.live || <span className="text-soft">천천히 말씀하세요.</span>}</p>
          <p className="text-center text-soft">말씀을 마치고 잠시 계시면 {buddy.name}가 대답해요.</p>
          <button className="btn main" onClick={speech.stop}>다 말했어요</button>
        </div>
      ) : asking ? (
        <div className="card">
          <h2>이야기하기 전에 알려 드려요</h2>
          <p>나누신 말씀은 AI 회사(미국 앤트로픽)에 보내져요. 그 회사에 30일 동안 보관될 수 있어요. 사랑방에는 남기지 않아요.</p>
          <p>말씀을 글로 바꾸는 동안 목소리가 구글이나 애플 같은 브라우저 회사의 서버로 보내져요.</p>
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
      <div ref={foot} className="scroll-mb-24" />
    </div>
  );
}

// 할머니나 할아버지를 고르고 왔으면 인물을 고르고, 인물을 골랐으면 이야기한다.
export default function BuddyPage() {
  const { who } = useParams<{ who: string }>();
  if (isBuddy(who)) return <BuddyTalk key={who} who={who} />;
  const kind = KINDS.find((k) => k.id === who);
  if (!kind) notFound();
  return <BuddyPick title={`어떤 ${kind.name.slice(3)}가 좋으세요?`} items={BUDDY_IDS[kind.id].map((id) => ({ href: `/buddy/${id}`, face: id, name: BUDDIES[id].name, about: BUDDIES[id].about }))} />;
}
