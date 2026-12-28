"use client";
import { useEffect, useRef, useState } from "react";
import { useBack } from "@/components/shell";

// 게임방: 혼자서도 머리 쓰며 쉬어 가는 놀이. 점수는 저장하지 않고 돈이나 점수를 걸지 않는다.
// 치매를 막는다고 확인된 놀이가 아니므로 화면에 "치매 예방"이라고 쓰지 않는다.
type Game = "hwatu" | "proverb" | "quick";
const GAMES: { id: Game; title: string; about: string }[] = [
  { id: "hwatu", title: "화투 짝 맞추기", about: "덮인 화투 패에서 같은 달 두 장을 찾아요." },
  { id: "proverb", title: "속담 이어 말하기", about: "빈칸에 들어갈 말을 골라요." },
  { id: "quick", title: "빨리 보고 고르기", about: "잠깐 보인 그림을 기억해서 골라요." },
];

const shuffle = <T,>(list: T[]) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// 알림 문구는 화면 읽기 프로그램도 읽는다.
const Status = ({ text, good }: { text: string; good?: boolean }) => (
  <p role="status" className={`rounded-2xl px-4 py-3 text-center font-bold ${good ? "bg-sun text-ink" : "bg-white text-umber"}`}>{text}</p>
);

// 화투 짝 맞추기: 12달 가운데 4달을 골라 8장을 깐다. 틀리면 1.5초 동안 보여 준 뒤 다시 덮는다.
const MONTHS = ["솔", "매화", "벚꽃", "흑싸리", "난초", "모란", "홍싸리", "공산", "국화", "단풍", "오동", "비"];
const deal = () => shuffle(shuffle(MONTHS.map((_, i) => i + 1)).slice(0, 4).flatMap((m) => [m, m])).map((month, id) => ({ id, month }));

function Hwatu() {
  const [cards, setCards] = useState(deal);
  const [open, setOpen] = useState<number[]>([]);
  const [found, setFound] = useState<number[]>([]);
  const [tries, setTries] = useState(0);
  const [said, setSaid] = useState({ text: "같은 달 두 장을 찾아보세요.", good: false });
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(wait.current), []);
  const done = found.length === cards.length / 2;
  const flip = (i: number) => {
    // 덮는 동안이나 이미 연 패는 눌러도 아무 일이 없다. 손떨림으로 두 번 눌려도 한 번만 센다.
    if (wait.current || open.includes(i) || found.includes(cards[i].month)) return;
    const next = [...open, i];
    setOpen(next);
    if (next.length < 2) return;
    setTries((n) => n + 1);
    if (cards[next[0]].month === cards[next[1]].month) {
      setFound((f) => [...f, cards[i].month]);
      setOpen([]);
      setSaid({ text: `${cards[i].month}월 짝을 찾았어요!`, good: true });
      return;
    }
    setSaid({ text: "다른 달이에요. 잘 봐 두세요.", good: false });
    wait.current = setTimeout(() => { wait.current = undefined; setOpen([]); setSaid({ text: "다시 두 장을 골라 보세요.", good: false }); }, 1500);
  };
  const again = () => { clearTimeout(wait.current); wait.current = undefined; setCards(deal()); setOpen([]); setFound([]); setTries(0); setSaid({ text: "같은 달 두 장을 찾아보세요.", good: false }); };
  return (
    <>
      <Status text={done ? `다 찾으셨어요! ${tries}번 만에 찾으셨어요.` : said.text} good={done || said.good} />
      <div className="grid grid-cols-2 gap-3">
        {cards.map((c, i) => {
          const up = open.includes(i) || found.includes(c.month);
          return (
            <button key={c.id} onClick={() => flip(i)} aria-label={up ? `${c.month}월 ${MONTHS[c.month - 1]}` : `덮인 패 ${i + 1}번`}
              className={`flex min-h-[5.5rem] flex-col items-center justify-center rounded-2xl border-4 font-extrabold ${up ? "border-coral bg-white text-ink" : "border-white bg-coral text-white active:bg-umber"} ${found.includes(c.month) ? "opacity-60" : ""}`}>
              {up ? <><span className="text-[max(24px,1.6rem)] leading-tight">{c.month}월</span><span>{MONTHS[c.month - 1]}</span></> : <span aria-hidden="true">사랑방</span>}
            </button>
          );
        })}
      </div>
      {done ? <button className="btn main" onClick={again}>다시 하기</button> : <p className="text-soft">맞춘 짝 {found.length} / {cards.length / 2}</p>}
    </>
  );
}

// 속담 이어 말하기: 한 판에 다섯 문제. 틀려도 정답을 알려 주고 넘어간다.
const PROVERBS = [
  { before: "가는 말이 고와야", after: "말이 곱다", answer: "오는", wrong: ["보는", "듣는"] },
  { before: "낮말은 새가 듣고 밤말은", after: "가 듣는다", answer: "쥐", wrong: ["개", "소"] },
  { before: "소 잃고", after: "고친다", answer: "외양간", wrong: ["지붕", "대문"] },
  { before: "세 살 버릇", after: "까지 간다", answer: "여든", wrong: ["열 살", "스무 살"] },
  { before: "원숭이도", after: "에서 떨어진다", answer: "나무", wrong: ["지붕", "다리"] },
  { before: "발 없는 말이", after: "간다", answer: "천 리", wrong: ["십 리", "백 리"] },
  { before: "티끌 모아", after: "", answer: "태산", wrong: ["모래성", "돌담"] },
  { before: "백지장도", after: "", answer: "맞들면 낫다", wrong: ["접으면 낫다", "모으면 낫다"] },
  { before: "고생 끝에", after: "이 온다", answer: "낙", wrong: ["봄", "비"] },
  { before: "하늘이 무너져도 솟아날", after: "이 있다", answer: "구멍", wrong: ["사다리", "문"] },
];
const ROUND = 5;
const quiz = () => shuffle(PROVERBS).slice(0, ROUND).map((p) => ({ ...p, choices: shuffle([p.answer, ...p.wrong]) }));

function Proverb() {
  const [list, setList] = useState(quiz);
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<string>();
  const [right, setRight] = useState(0);
  if (at === ROUND) return (
    <>
      <Status text={`${ROUND}문제 가운데 ${right}개 맞히셨어요.`} good />
      <button className="btn main" onClick={() => { setList(quiz()); setAt(0); setRight(0); setPicked(undefined); }}>다시 하기</button>
    </>
  );
  const q = list[at];
  const pick = (c: string) => { if (picked) return; setPicked(c); if (c === q.answer) setRight((n) => n + 1); };
  return (
    <>
      <p className="text-soft">{at + 1}번째 문제 / {ROUND}문제</p>
      <p className="rounded-3xl bg-white p-5 text-[max(24px,1.5rem)] leading-snug font-bold">{q.before} <span className="inline-block min-w-16 border-b-4 border-wheat text-center">{picked ? q.answer : " "}</span> {q.after}</p>
      <div className="flex flex-col gap-3">
        {q.choices.map((c) => (
          <button key={c} className={`btn ${picked && c === q.answer ? "main" : "line"}`} disabled={!!picked && c !== q.answer && c !== picked} onClick={() => pick(c)}>{c}</button>
        ))}
      </div>
      {picked ? <>
        <Status text={picked === q.answer ? "맞았어요!" : `정답은 "${q.answer}"예요.`} good={picked === q.answer} />
        <button className="btn main" onClick={() => { setAt(at + 1); setPicked(undefined); }}>{at + 1 === ROUND ? "결과 보기" : "다음 문제"}</button>
      </> : null}
    </>
  );
}

// 빨리 보고 고르기: 그림 하나를 잠깐 보여 주고 세 가지 가운데 고른다.
// 처음에는 3초 보여 주고, 맞히면 0.5초씩 줄여 1초까지, 틀리면 다시 0.5초 늘린다.
const THINGS = [
  { name: "사과", icon: "🍎" }, { name: "생선", icon: "🐟" }, { name: "꽃", icon: "🌸" }, { name: "버스", icon: "🚌" },
  { name: "우산", icon: "☂️" }, { name: "집", icon: "🏠" }, { name: "강아지", icon: "🐶" }, { name: "배", icon: "⛵" },
];
const ask = () => { const [a, b, c] = shuffle(THINGS); return { show: a, choices: shuffle([a, b, c]) }; };

function Quick() {
  const [q, setQ] = useState(ask);
  const [step, setStep] = useState<"ready" | "look" | "pick" | "said">("ready");
  const [ms, setMs] = useState(3000);
  const [picked, setPicked] = useState<string>();
  const [right, setRight] = useState(0);
  const [at, setAt] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const look = () => { setStep("look"); timer.current = setTimeout(() => setStep("pick"), ms); };
  const pick = (name: string) => {
    if (step !== "pick") return;
    const ok = name === q.show.name;
    setPicked(name);
    setStep("said");
    if (ok) setRight((n) => n + 1);
    setMs((m) => (ok ? Math.max(1000, m - 500) : Math.min(3000, m + 500)));
  };
  const next = () => { setAt(at + 1); setQ(ask()); setPicked(undefined); setStep("ready"); };
  if (at === ROUND) return (
    <>
      <Status text={`${ROUND}번 가운데 ${right}번 맞히셨어요.`} good />
      <button className="btn main" onClick={() => { setAt(0); setRight(0); setMs(3000); setQ(ask()); setStep("ready"); }}>다시 하기</button>
    </>
  );
  return (
    <>
      <p className="text-soft">{at + 1}번째 / {ROUND}번 · 그림은 {ms / 1000}초 보여요</p>
      <div className="grid min-h-48 place-items-center rounded-3xl bg-white p-5 text-center">
        {step === "look" ? <span role="img" aria-label={q.show.name} className="text-[7rem] leading-none">{q.show.icon}</span>
          : step === "ready" ? <p className="font-bold">버튼을 누르면 그림이 잠깐 나와요. 잘 봐 두세요.</p>
          : <p className="font-bold">방금 본 그림은 무엇이었나요?</p>}
      </div>
      {step === "ready" ? <button className="btn main" onClick={look}>그림 보기</button> : null}
      {step === "pick" || step === "said" ? (
        <div className="grid grid-cols-3 gap-3">
          {q.choices.map((c) => (
            <button key={c.name} disabled={step === "said" && c.name !== q.show.name && c.name !== picked} onClick={() => pick(c.name)}
              className={`flex min-h-28 flex-col items-center justify-center gap-1 rounded-2xl border-2 font-bold ${step === "said" && c.name === q.show.name ? "border-bark bg-sun text-ink" : "border-wheat bg-white text-umber"} disabled:opacity-55`}>
              <span aria-hidden="true" className="text-5xl leading-none">{c.icon}</span>{c.name}
            </button>
          ))}
        </div>
      ) : null}
      {step === "said" ? <>
        <Status text={picked === q.show.name ? "맞았어요!" : `방금 본 그림은 "${q.show.name}"이었어요.`} good={picked === q.show.name} />
        <button className="btn main" onClick={next}>{at + 1 === ROUND ? "결과 보기" : "다음"}</button>
      </> : null}
    </>
  );
}

export default function Games() {
  const [game, setGame] = useState<Game>();
  const close = useBack(!!game, () => { setGame(undefined); scrollTo(0, 0); });
  const now = GAMES.find((g) => g.id === game);
  if (now) return (
    <div className="page">
      <div className="flex flex-col gap-2"><h1>{now.title}</h1><p>{now.about}</p></div>
      {game === "hwatu" ? <Hwatu /> : game === "proverb" ? <Proverb /> : <Quick />}
      <button className="btn plain" onClick={close}>다른 게임 고르기</button>
    </div>
  );
  return (
    <div className="page">
      <div className="flex flex-col gap-2"><h1>게임방</h1><p>머리 쓰며 쉬어 가는 놀이예요. 점수는 남지 않아요.</p></div>
      {GAMES.map((g) => (
        <button key={g.id} className="card items-start text-left active:bg-butter" onClick={() => { setGame(g.id); scrollTo(0, 0); }}>
          <span className="text-[max(22px,1.4rem)] font-extrabold text-umber">{g.title}</span>
          <span>{g.about}</span>
        </button>
      ))}
    </div>
  );
}
