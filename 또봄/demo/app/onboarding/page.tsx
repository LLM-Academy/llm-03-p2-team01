"use client";
import { use, useEffect, useRef, useState } from "react";
import JoinForm from "@/components/join-form";
import { useMe } from "@/components/shell";
import { NOT_HEARD, useDictation } from "@/components/speech";
import { MIC } from "@/components/asr";
import { api, markHere, message, Problem, readAloud, stopSound, useAction } from "@/components/ui";
import { fixOf, nickAnswer, nickOf, over65Of, storeOf, wants } from "@/lib/answer";
import { ANY, BUDDY } from "@/lib/options";
import { regionOf } from "@/lib/region";

const ASKS = [
  { title: "만 65세 이상이세요?", hint: "“예” 또는 “아니요”", say: "만 65세 이상이세요? 예, 아니요로 말씀해 주세요." },
  { title: "평소에 불리는 별명이 있으세요?", hint: "“다들 해운대댁이라고 불러요”", say: "평소에 불리는 별명이 있으세요? 있으시면 알려 주세요." },
  { title: "어떤 것을 좋아하세요?", hint: "“아침마다 산에 가고, 손주 옷도 떠 주고 그래요”", say: "어떤 것을 좋아하세요? 길게 말씀하셔도 돼요." },
  { title: "어디에 사세요?", hint: "“해운대구에 살아요”", say: "어디에 사세요? 무슨 구인지만 말씀해 주세요." },
  { title: "어떤 친구를 만나고 싶으세요?", hint: "“저녁에 이야기 나눌 사람이면 좋겠어요”", say: "어떤 친구를 만나고 싶으세요?" },
];
// 바깥 보관소를 쓰는 서버에서만 마지막에 여쭙는다. 동의하지 않아도 가입된다.
const KEEP_ASK = {
  title: "말씀을 보관해 둘까요?", hint: "“예” 또는 “아니요”",
  say: "마지막으로 하나만 여쭐게요. 별명과 좋아하시는 것, 만나고 싶은 친구, 사시는 구, 그리고 저와 이야기하며 쌓이는 인생 이야기를 사라지지 않게 바깥 보관소에 맡겨 두려고 해요. 또봄을 떠나시거나 설정에서 그만두시면 지워 드려요. 싫다고 하셔도 그대로 쓰실 수 있어요. 보관해 둘까요? 예, 아니요로 말씀해 주세요.",
};
// 스크롤하지 않고 한 화면에서 보시도록 짧게 쓴다
const KEEP_FACTS = [
  ["무엇을", "별명, 좋아하는 것, 만나고 싶은 친구, 사는 구, 가입한 때, 인생 이야기"],
  ["어디에", "사라지지 않게 외부 보관 서비스(Supabase)에"],
  ["언제까지", "떠나시거나 설정에서 그만두실 때까지"],
  ["싫으시면", "그대로 쓰시되, 글이 사라질 수 있어요"],
];
const [AGE, NICK, LIKES, PLACE, , KEEP] = [0, 1, 2, 3, 4, 5]; // 질문 차례
// 버튼이 없으므로, 못 알아들었을 때는 그대로 따라 하실 수 있는 말을 알려 드린다
const LOST = [
  "잘 듣지 못했어요. 만 65세가 넘으셨으면 “예”라고 말씀해 주세요.",
  "별명을 듣지 못했어요. “해운대댁”처럼 별명만 말씀해 주세요.",
  "제가 잘 못 알아들었어요. 요즘 자주 하시는 일을 편하게 말씀해 주세요.",
  "무슨 구에 사시는지 다시 말씀해 주세요. “해운대구”처럼요.",
  "제가 잘 못 알아들었어요. 어떤 분이면 좋으실지 편하게 말씀해 주세요.",
  "제가 잘 못 알아들었어요. 보관해도 되면 “예”, 싫으시면 “아니요”라고 말씀해 주세요.",
];
// 종교나 병처럼 이웃에게 보이면 안 되는 말씀만 하셨을 때
const SECRET = "그 말씀은 이웃에게 보일 수 있어 적지 않을게요. 다른 것도 들려주세요.";
// 두 번 여쭤도 못 알아듣거나 AI가 안 되면 붙잡지 않고 넘어간다. 나중에 설정에서 고친다
const LATER = { likes: "좋아하시는 것은 천천히 알아갈게요.", friend: "어떤 친구든 반갑게 만나실 수 있게 할게요." };
const WIDE = { likes: "이것저것 두루 좋아하시는군요.", friend: "누구든 반갑게 맞아 주시는군요." };
// 별명이 있다고만, 또는 없다고 하셨을 때 이어서 여쭙는 말
const NAMED = "좋아요! 뭐라고 불리세요?";
const UNNAMED = "괜찮아요. 그럼 제가 뭐라고 불러 드릴까요? “해운대댁”처럼 편하게 지어 주세요.";
const PAUSE = 2000; // 이만큼 조용하면 저절로 마치고 다음 질문으로 간다
const LONG_PAUSE = 3000; // 좋아하는 것은 생각하며 길게 말씀하시므로 더 기다린다
const TRIES = 3; // 이만큼 알아듣지 못하면 마이크를 끄고 쉰다. TV 소리를 계속 듣지 않게 하려는 것이다
const TOO_YOUNG = "또봄은 만 65세 이상 어르신을 위한 곳이에요. 제가 잘못 들었으면 “예”, 둘러만 보시려면 “둘러볼래요”라고 말씀해 주세요.";
const TAP = "화면을 한 번 누르시면 다시 여쭤볼게요.";
const HELLO = `반가워요, ${BUDDY.name}예요! 저랑 잠깐 이야기하고 들어가요.`;
// 말씀하신 것으로 회원이 된 것을 숨기지 않고 알린다
// 보관하기로 했는지도 되짚어, 잘못 알아들었으면 아실 수 있게 한다
const welcome = (nick: string, same = false, store: boolean | null = null) => `${nick} 님, 어서 오세요! ${same ? "같은 별명을 쓰시는 분이 계셔서 번호를 붙였어요. " : ""}들려주신 말씀으로 또봄에 자리를 만들었어요. ${store === null ? "" : store ? "말씀은 잘 보관해 둘게요. " : "말씀은 보관하지 않을게요. 마음이 바뀌시면 설정에서 고르세요. "}이제 같이 둘러봐요.`;
const HELLO_WAIT = 500; // 화면이 바뀌고 나서 인사한다

// 봄이가 서는 꽃밭. 크기와 자리는 봄이와 이야기하기(app/buddy/page.tsx의 SCENE, FLOWER)와 같다. 한쪽을 바꾸면 함께 맞춘다.
const Scene = ({ low }: { low: boolean }) => (
  <div className={`relative -z-10 -mx-5 grow ${low ? "min-h-[calc(var(--w)*.3)]" : "min-h-[calc(var(--w)*.64)]"}`} aria-hidden="true">
    <div className="@container-size absolute inset-0">
      <div className="absolute top-[calc(var(--t)-var(--d)*1.128)] left-1/2 w-[calc(var(--d)*1.671)] -translate-x-1/2 [--d:clamp(var(--w)*.6,(100cqh-3.4rem)/1.32,var(--w)*.7)] [--t:max(min(3.4rem,100cqh-var(--d)),(100cqh-var(--d)*1.32)*.7)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/character/bomi-scene.webp" alt="" width={864} height={2472} className="w-full max-w-none" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/character/bomi-flower.webp" alt="" width={816} height={816} className={`rooted absolute top-[22.53%] left-[7.64%] w-[84.84%] max-w-none origin-[48.2%_95.2%] ${low ? "[@media(max-height:759px)]:hidden" : ""}`} />
      </div>
    </div>
  </div>
);

type Form = { over65: boolean | null; nick: string; interests: string[]; relation: string[]; gu: string; store: boolean | null };
const EMPTY: Form = { over65: null, nick: "", interests: [], relation: [], gu: "", store: null };
const answers = (f: Form) => [f.over65, f.nick, f.interests.length, f.gu, f.relation.length, f.store !== null];

// 봄이가 다섯 가지와 보관해도 될지를 소리로 묻고, 저절로 듣고, 조용해지면 적은 뒤 다음 질문으로 간다. 다 들으면 따로 확인하는 단계 없이 회원으로 맞이하고 홈으로 간다.
// 가입 절차처럼 느껴지지 않게 질문 번호를 보여주지 않는다. 적은 것은 봄이가 되짚어 말하고, "별명이 틀렸어요"라고 하시면 그것만 다시 여쭙는다. 나중에는 설정에서 고친다.
// 사용자 요청(2026-12-30)으로 버튼과 적는 칸을 두지 않는다. 시연용 '가상 회원으로 보기' 하나만 예외다. 화면 아무 데나 누르는 것은 쉬다가 다시 이어 갈 때만 쓴다.
// 가입 화면은 처음에 뜨지 않는다. 손님이 사람과 만나는 화면을 누르면 그 주소를 next로 들고 온다.
export default function Onboarding({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const asked = use(searchParams).next;
  const after = typeof asked === "string" && /^\/(?!\/)/.test(asked) && !asked.startsWith("/onboarding") ? asked : "/";
  const { users, storing, real } = useMe();
  const [typing, setTyping] = useState(false); // 말로 할 수 없어 글로 적는지
  const [asks] = useState(() => (storing ? [...ASKS, KEEP_ASK] : ASKS)); // 이야기하는 동안 질문 수가 바뀌지 않게 한다
  const DONE = asks.length; // 다 여쭙고 들어가는 때
  const [step, setStep] = useState(0);
  const [stop, setStop] = useState("");
  const [saying, setSaying] = useState(false);
  const [sorting, setSorting] = useState(false);
  const [lead, setLead] = useState(""); // 질문 앞에 봄이가 건네는 말
  const [instead, setInstead] = useState(""); // 질문 대신 보여주는 봄이의 말
  const [started, setStarted] = useState(false);
  const { busy, act } = useAction();
  const title = useRef<HTMLHeadingElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const greeted = useRef(false);
  const box = useRef(EMPTY); // 말이 끝난 순간의 최신 답
  const now = useRef(0); // 지금 질문
  const heard = useRef(-1); // 듣고 있는 질문. 그만 들으면 -1이라 늦게 온 말을 버린다
  const missed = useRef(0);
  const unsure = useRef(0); // 지금 질문에서 말씀은 들었지만 뜻을 알아듣지 못한 횟수
  const joined = useRef(false);
  const pause = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => { if (step) title.current?.focus({ preventScroll: true }); scrollTo(0, 0); }, [step]);
  useEffect(() => () => { clearTimeout(pause.current); stopSound(); }, []);
  const set = (p: Partial<Form>) => { box.current = { ...box.current, ...p }; };

  const ear = useRef({ start: () => {}, stop: () => {} });
  // 주소로 바로 열면 브라우저가 소리를 막지만, 마이크가 켜져 있는 동안에는 허용한다(2026-12-31 Chrome에서 확인). 눌러 달라고 하지 않고 마이크부터 열어 둔 채 읽는다.
  // 그래도 막히면 질문은 글로 보이므로 읽지 않고 이어 간다. still은 그때 글을 보여줄 시간이다.
  const mic = useRef<MediaStream>(undefined);
  const turn = useRef(0); // 마이크를 여는 동안 다른 말로 바뀌었거나 화면을 떠났으면 읽지 않는다
  const letGo = () => { mic.current?.getTracks().forEach((t) => t.stop()); mic.current = undefined; };
  useEffect(() => () => { turn.current++; letGo(); }, []);
  const say = async (text: string, then?: () => void, still = 0) => {
    const mine = ++turn.current;
    const end = () => { setSaying(false); if (!then) letGo(); then?.(); }; // 쉴 때는 마이크를 끈다
    clearTimeout(pause.current);
    setSaying(true);
    if (navigator.userActivation?.hasBeenActive ?? true) { letGo(); return readAloud(text, end, { personal: true }); }
    if (!mic.current?.active) {
      const opened = await navigator.mediaDevices?.getUserMedia({ audio: MIC }).catch(() => undefined);
      if (mine !== turn.current) return opened?.getTracks().forEach((t) => t.stop());
      mic.current = opened;
    }
    const from = performance.now();
    readAloud(text, () => { if (performance.now() - from < 1000) pause.current = setTimeout(end, still); else end(); }, { personal: true }); // 막히면 곧바로 끝난다
  };
  const quiet = () => { turn.current++; letGo(); clearTimeout(pause.current); stopSound(); setSaying(false); heard.current = -1; ear.current.stop(); };
  const listen = () => { heard.current = now.current; ear.current.start(); };
  const ask = (lead = "") => { setStop(""); setInstead(""); setLead(lead); say(`${lead} ${asks[now.current].say}`.trim(), listen); };
  // 단계마다 기록을 남겨서 휴대폰·브라우저 뒤로 가기가 한 단계씩 돌아가게 한다.
  const jump = (n: number) => { history.pushState({ step: n }, ""); now.current = n; missed.current = 0; unsure.current = 0; setInstead(""); setStep(n); };
  const enter = () => act(async () => {
    setStop("");
    try {
      const { nick } = await api<{ nick: string }>("POST", "members", { ...box.current, over65: box.current.over65 === true });
      const hi = welcome(nick, nick !== box.current.nick, box.current.store);
      joined.current = true;
      markHere();
      jump(DONE);
      setInstead(hi);
      say(hi, () => location.assign(after), 4000);
    } catch (e) {
      const text = message(e);
      setStop(text);
      say(`${text} ${TAP}`);
    }
  });
  // 아직 답하지 않은 다음 질문으로 간다. 다 답하셨으면 들어간다.
  const forward = (lead: string) => { const n = answers(box.current).slice(0, DONE).findIndex((a) => !a); if (n < 0) return enter(); jump(n); ask(lead); };
  // 알아듣지 못했을 때. 몇 번 다시 여쭙고, 그래도 안 되면 쉰다.
  const retry = (text: string) => {
    setStop(text);
    if (++missed.current < TRIES) say(text, listen);
    else { missed.current = 0; say(`${text} ${TAP}`); }
  };
  const greet = () => { greeted.current = true; setStarted(true); ask(after === "/" ? HELLO : `${HELLO} 그러면 이웃도 만나실 수 있어요.`); };

  const hear = async (said: string) => {
    const at = heard.current;
    if (at < 0 || at !== now.current) return;
    heard.current = -1;
    const wish = wants(said);
    if (wish === "again") return ask();
    const fix = fixOf(said);
    if (fix !== null && fix < at) { jump(fix); return ask("다시 여쭤볼게요."); }
    if (at === AGE) {
      if (wish === "browse") { markHere(); return location.assign("/"); }
      const yes = over65Of(said, new Date().getFullYear());
      if (yes === null) return retry(LOST[AGE]);
      set({ over65: yes });
      if (yes) return forward("고마워요.");
      missed.current = 0;
      setStop(TOO_YOUNG);
      return say(TOO_YOUNG, listen);
    }
    if (at === NICK) {
      const has = nickAnswer(said);
      if (has) {
        if (++missed.current >= TRIES) { missed.current = 0; setStop(LOST[NICK]); return say(`${LOST[NICK]} ${TAP}`); }
        const text = has === "yes" ? NAMED : UNNAMED;
        setStop(""); setLead(""); setInstead(text);
        return say(text, listen);
      }
      const nick = nickOf(said);
      if (!nick) return retry(LOST[NICK]);
      set({ nick });
      return forward(`${nick} 님, 반가워요.`);
    }
    if (at === PLACE) { const gu = regionOf(said); if (!gu) return retry(LOST[PLACE]); set({ gu }); return forward(`${gu}, 적어 두었어요.`); }
    if (at === KEEP) {
      const store = storeOf(said);
      if (store === null && !unsure.current++) return retry(LOST[KEEP]);
      set({ store: store === true }); // 두 번 여쭤도 분명하지 않으면 동의하지 않으신 것으로 한다
      return forward("");
    }
    const kind = at === LIKES ? "likes" : "friend";
    const take = (items: string[], lead: string) => { set(kind === "likes" ? { interests: items } : { relation: items }); forward(lead); };
    setSorting(true);
    try {
      const { items, secret } = await api<{ items: string[] | null; secret?: boolean }>("POST", "ai/sort", { kind, text: said.slice(0, 1000) });
      if (at !== now.current) return;
      if (!items?.length) return unsure.current++ ? take([ANY[kind]], LATER[kind]) : retry(secret ? SECRET : LOST[at]);
      take(items, items[0] === ANY[kind] ? WIDE[kind] : `${items.join(", ")}, 적어 두었어요.`);
    } catch (e) {
      if (at !== now.current) return;
      if (unsure.current++) take([ANY[kind]], LATER[kind]); else retry(message(e));
    } finally {
      setSorting(false);
    }
  };
  const speech = useDictation(hear, (text) => {
    if (heard.current < 0 || !text) return;
    heard.current = -1;
    // 아무 말씀이 없으면 다시 여쭙고, 마이크 문제면 까닭을 알리고 쉰다.
    if (text === NOT_HEARD) return retry("말씀을 듣지 못했어요. 다시 말씀해 주세요.");
    setStop(text);
    say(`${text} ${TAP}`);
  }, { typing: false, pause: step === LIKES ? LONG_PAUSE : PAUSE });
  useEffect(() => { ear.current = speech; });

  const idle = !saying && !speech.on && !sorting && !busy && step < DONE;
  const tap = () => { if (!idle) return; missed.current = 0; if (!greeted.current) return; if (answers(box.current).slice(0, DONE).every(Boolean) && step === DONE - 1) enter(); else ask(); };

  // 시연용. 이야기하지 않고 가상 회원 한 명(1번)으로 바로 들어간다. 다른 가상 회원과 운영자는 /demo에서 고른다.
  const visit = () => { quiet(); act(async () => {
    try {
      await api("POST", "demo/enter", { id: 1 });
      markHere();
      location.assign(after);
    } catch (e) {
      setStop(message(e));
    }
  }); };

  const halt = useRef(quiet);
  const hello = useRef(greet);
  useEffect(() => { halt.current = quiet; hello.current = greet; });
  // 들어오면 봄이가 먼저 인사하고 묻는다.
  useEffect(() => {
    const wait = setTimeout(() => { if (!greeted.current) hello.current(); }, HELLO_WAIT);
    return () => clearTimeout(wait);
  }, []);
  // 말씀이 늘어나도 대화 칸이 보이게 따라간다.
  const talking = !!speech.live;
  useEffect(() => { panel.current?.scrollIntoView({ block: "nearest" }); }, [step, saying, sorting, speech.on, talking, stop]);
  useEffect(() => {
    const pop = (e: PopStateEvent) => {
      halt.current();
      if (joined.current) return location.assign(after); // 이미 회원이 되셨다
      now.current = (e.state as { step?: number } | null)?.step ?? 0;
      missed.current = 0;
      setSorting(false); setStop(""); setLead(""); setInstead(""); setStep(now.current);
    };
    addEventListener("popstate", pop);
    return () => removeEventListener("popstate", pop);
  }, [after]);

  const pulse = <span className="pulse size-4 shrink-0 rounded-full bg-current" />;
  const bar = "flex items-center gap-3 border-t-2 border-sun pt-3 text-[1.2rem] font-extrabold";
  if (typing) return <JoinForm onDone={() => { joined.current = true; markHere(); location.assign(after); }} />;
  return (
    // cursor-pointer: 아이폰은 이것이 있어야 버튼이 아닌 곳을 누른 것도 알려 준다
    <div className={`page relative isolate grow gap-4! overflow-clip bg-[#7d9c48] pt-0! [--w:min(100vw,30rem)] ${idle ? "cursor-pointer" : ""}`} onClick={tap}>
      <Scene low={step === KEEP && step < DONE} />
      <div ref={panel} className="flex scroll-my-6 flex-col gap-3 rounded-3xl border-3 border-sun bg-butter/94 px-5 pt-3 pb-4 shadow-[0_4px_14px_rgb(42_38_32/.25)]">
        <p className="flex items-center gap-2 font-bold text-umber">
          {/* 키가 작은 화면에서는 큰 꽃의 얼굴이 잘리므로 여기에 작게 보여준다 */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {step === KEEP && step < DONE ? <img src="/character/bomi-face.webp" alt="" className="hidden size-9 [@media(max-height:759px)]:block" /> : null}
          AI 말동무 {BUDDY.name}
        </p>
        <div>
          {step < DONE && step !== KEEP && (lead || !step) ? <p className="text-[1.2rem] leading-snug font-bold">{lead || HELLO}</p> : null}
          <h1 ref={title} tabIndex={-1} className="text-[1.35rem]! leading-snug! outline-none!" style={{ boxShadow: "none" }}>{instead || asks[step]?.title}</h1>
        </div>
        {step === KEEP && step < DONE ? <dl className="flex flex-col gap-1 rounded-xl bg-white px-3 py-2 leading-snug">{KEEP_FACTS.map(([k, v]) => <div key={k}><dt className="mr-2 inline font-bold text-umber">{k}</dt><dd className="inline">{v}</dd></div>)}</dl> : null}
        {stop ? <div className="rounded-xl bg-white"><Problem text={stop} /></div> : null}
        {speech.live ? <div className="border-t-2 border-sun pt-3"><p className="font-bold text-umber">내 말씀</p><p>{speech.live}</p></div> : null}
        {sorting || busy ? <p role="status" className={`${bar} text-umber`}>{pulse}{`${BUDDY.name}가 적고 있어요`}</p> : null}
        {speech.on ? <p role="status" className={`${bar} text-coral`}>{pulse}{speech.ready ? "지금 말씀하세요" : "마이크를 켜고 있어요"}</p> : null}
        {speech.on && !speech.live && step < DONE ? <p>예: {asks[step].hint}</p> : null}
        {idle && started ? <p role="status" className="border-t-2 border-sun pt-3 font-bold">{TAP}</p> : null}
      </div>
      {/* 마이크가 안 되는 기기에서도 들어오실 수 있게, 실제 사용자를 받는 서버에서는 한 번이라도 알아듣지 못하면 글로 적는 길을 보여준다 */}
      {real && stop && step < DONE && !busy ? <button type="button" className="btn line" onClick={(e) => { e.stopPropagation(); quiet(); setTyping(true); }}>글로 적을게요</button> : null}
      {step === AGE && users.some((u) => u.id === 1) ? <button type="button" className="btn line" disabled={busy} onClick={(e) => { e.stopPropagation(); visit(); }}>가상 회원으로 보기</button> : null}
    </div>
  );
}
