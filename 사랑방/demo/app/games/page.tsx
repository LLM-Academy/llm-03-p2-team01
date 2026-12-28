"use client";
import { useEffect, useRef, useState } from "react";
import Marbles from "@/components/marbles";
import { useBack } from "@/components/shell";

// 게임방: 혼자서도 머리 쓰며 쉬어 가는 놀이. 점수는 저장하지 않고 돈이나 점수를 걸지 않는다.
// 치매를 막는다고 확인된 놀이가 아니므로 화면에 "치매 예방"이라고 쓰지 않는다.
type Game = "marble" | "hwatu" | "proverb" | "quick";
const GAMES: { id: Game; title: string; about: string }[] = [
  { id: "marble", title: "구슬 맞추기", about: "같은 색 구슬 3개를 한 줄로 맞춰요. 단계마다 제한시간이 있어요." },
  { id: "hwatu", title: "화투 짝 맞추기", about: "덮인 화투 패에서 같은 달 두 장을 찾아요. 판이 올라갈수록 패가 늘어나요." },
  { id: "proverb", title: "속담 이어 말하기", about: "빈칸에 들어갈 말을 골라요." },
  { id: "quick", title: "빨리 보고 고르기", about: "차례로 나오는 그림을 기억해서 골라요. 단계마다 그림이 하나씩 늘어나요." },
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

// 맞히면 이만큼 기다렸다가 저절로 다음 문제나 다음 판으로 넘어간다. 기다리기 싫으면 버튼을 바로 눌러도 된다.
const AUTO = 3000;

// 화투 짝 맞추기: 다섯 판. 판이 올라갈수록 짝이 3, 4, 5, 6, 8쌍으로 늘어난다.
// 판마다 12달 가운데 몇 달을 골라 두 장씩 깐다. 틀리면 1.5초 동안 보여 준 뒤 다시 덮는다.
const MONTHS = ["솔", "매화", "벚꽃", "흑싸리", "난초", "모란", "홍싸리", "공산", "국화", "단풍", "오동", "비"];
// 화투 그림에서 따온 달마다의 그림: 솔, 매화의 새, 벚꽃, 흑싸리, 난초, 모란의 나비, 홍싸리의 멧돼지, 공산의 달, 국화의 술잔, 단풍의 사슴, 오동, 비의 우산
const PICS = ["🌲", "🐦", "🌸", "🌿", "🌱", "🦋", "🐗", "🌕", "🍶", "🦌", "🌳", "☔"];
const PAIRS = [3, 4, 5, 6, 8];
const deal = (pairs: number) => shuffle(shuffle(MONTHS.map((_, i) => i + 1)).slice(0, pairs).flatMap((m) => [m, m])).map((month, id) => ({ id, month }));
const START = "같은 달 두 장을 찾아보세요.";

function Hwatu() {
  const [round, setRound] = useState(0);
  const [cards, setCards] = useState(() => deal(PAIRS[0]));
  const [open, setOpen] = useState<number[]>([]);
  const [found, setFound] = useState<number[]>([]);
  const [tries, setTries] = useState(0);
  const [said, setSaid] = useState({ text: START, good: false });
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(wait.current), []);
  const done = found.length === cards.length / 2;
  const last = round === PAIRS.length - 1;
  const play = (r: number) => { clearTimeout(wait.current); wait.current = undefined; setRound(r); setCards(deal(PAIRS[r])); setOpen([]); setFound([]); setTries(0); setSaid({ text: START, good: false }); scrollTo(0, 0); };
  // 한 판을 다 찾으면 3초 뒤 다음 판으로 넘어간다
  useEffect(() => {
    if (!done || last) return;
    const t = setTimeout(() => play(round + 1), AUTO);
    return () => clearTimeout(t);
  }, [done, last, round]);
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
  const end = last ? `다섯 판을 모두 마치셨어요! 마지막 판은 ${tries}번 만에 찾으셨어요.` : `${round + 1}판을 다 찾으셨어요! ${tries}번 만에 찾으셨어요. 3초 뒤 다음 판으로 넘어가요.`;
  return (
    <>
      <p className="text-soft">{round + 1}판 / {PAIRS.length}판 · 짝 {cards.length / 2}쌍</p>
      <Status text={done ? end : said.text} good={done || said.good} />
      <div className={`grid gap-3 ${PAIRS[round] > 4 ? "grid-cols-3" : "grid-cols-2"}`}>
        {cards.map((c, i) => {
          const up = open.includes(i) || found.includes(c.month);
          return (
            <button key={`${round}-${c.id}`} onClick={() => flip(i)} aria-label={up ? `${c.month}월 ${MONTHS[c.month - 1]}` : `덮인 패 ${i + 1}번`}
              className={`flex min-h-[6.5rem] min-w-0 flex-col items-center justify-center rounded-2xl border-4 font-extrabold ${up ? "border-coral bg-white text-ink" : "border-white bg-coral text-white active:bg-umber"} ${found.includes(c.month) ? "opacity-60" : ""}`}>
              {up ? <><span aria-hidden="true" className="text-[2rem] leading-none">{PICS[c.month - 1]}</span><span className="text-[max(22px,1.4rem)] leading-tight">{c.month}월</span><span>{MONTHS[c.month - 1]}</span></> : <span aria-hidden="true">사랑방</span>}
            </button>
          );
        })}
      </div>
      {/* 패가 많으면 맨 위 알림이 화면 밖에 있으므로 버튼 위에도 짧게 알린다 */}
      {done ? <p className="text-center font-bold">{last ? "모든 판을 마치셨어요." : "곧 다음 판으로 넘어가요."}</p> : null}
      {done ? <button className="btn main" onClick={() => play(last ? 0 : round + 1)}>{last ? "처음 판부터 다시 하기" : "다음 판 바로 하기"}</button> : <p className="text-soft">맞춘 짝 {found.length} / {cards.length / 2}</p>}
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
// 답 글씨 크기: 가장 긴 낱말이 박스 너비(100cqi)의 92%를 넘지 않고, 줄 수만큼 높이에도 들어가게 한다. 19px보다 작아지지 않는다.
const fit = (text: string) => {
  const words = text.split(" ");
  const longest = Math.max(...words.map((w) => w.length));
  return `max(19px, ${Math.min(92 / longest, 80 / (words.length * 1.15), 60).toFixed(1)}cqi)`;
};
const quiz = () => shuffle(PROVERBS).slice(0, ROUND).map((p) => ({ ...p, choices: shuffle([p.answer, ...p.wrong]) }));

function Proverb() {
  const [list, setList] = useState(quiz);
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<string>();
  const [right, setRight] = useState(0);
  const q = list[at];
  const ok = !!q && picked === q.answer;
  const next = () => { setAt((n) => n + 1); setPicked(undefined); };
  // 맞히면 3초 뒤 다음 문제로 넘어간다. 틀리면 정답을 읽으시도록 버튼을 눌러야 넘어간다.
  useEffect(() => {
    if (!ok) return;
    const t = setTimeout(next, AUTO);
    return () => clearTimeout(t);
  }, [ok, at]);
  if (at === ROUND) return (
    <>
      <Status text={`${ROUND}문제 가운데 ${right}개 맞히셨어요.`} good />
      <button className="btn main" onClick={() => { setList(quiz()); setAt(0); setRight(0); setPicked(undefined); }}>다시 하기</button>
    </>
  );
  const pick = (c: string) => { if (picked) return; setPicked(c); if (c === q.answer) setRight((n) => n + 1); };
  const lastQ = at + 1 === ROUND;
  return (
    <>
      <p className="text-soft">{at + 1}번째 문제 / {ROUND}문제</p>
      <p className="rounded-3xl bg-white p-5 text-[max(24px,1.5rem)] leading-snug font-bold">{q.before} <span className="inline-block min-w-16 border-b-4 border-wheat text-center">{picked ? q.answer : " "}</span> {q.after}</p>
      {/* 답은 정사각형 박스 세 개. 글씨는 박스 너비에 맞춰 넘치지 않는 만큼 가장 크게 한다. */}
      <div className="grid grid-cols-3 gap-3">
        {q.choices.map((c) => (
          <button key={c} data-choice disabled={!!picked && c !== q.answer && c !== picked} onClick={() => pick(c)}
            className={`@container grid aspect-square min-w-0 place-items-center rounded-2xl border-4 p-1 text-center font-extrabold disabled:opacity-45 ${picked && c === q.answer ? "border-bark bg-sun text-ink" : picked === c ? "border-coral bg-white text-ink" : "border-wheat bg-white text-umber active:bg-butter"}`}>
            <span className="leading-[1.15] break-keep" style={{ fontSize: fit(c) }}>{c}</span>
          </button>
        ))}
      </div>
      {picked ? <>
        <Status text={ok ? `맞았어요! 3초 뒤 ${lastQ ? "결과를 보여 드려요" : "다음 문제로 넘어가요"}.` : `정답은 "${q.answer}"예요.`} good={ok} />
        <button className="btn main" onClick={next}>{lastQ ? "결과 보기" : "다음 문제"}</button>
      </> : null}
    </>
  );
}

// 빨리 보고 고르기: 다섯 단계. n단계에서는 그림 n개를 하나에 1초씩 차례로 보여 주고, 본 그림 + 2개의 보기 가운데 본 그림을 모두 고른다(순서는 상관없다).
// 버튼을 누르지 않아도 3, 2, 1을 센 뒤 저절로 시작한다.
const COUNT = 3;
const LOOK = 1000;
const LEVELS = 5;
const THINGS = [
  { name: "사과", icon: "🍎" }, { name: "생선", icon: "🐟" }, { name: "꽃", icon: "🌸" }, { name: "버스", icon: "🚌" },
  { name: "우산", icon: "☂️" }, { name: "집", icon: "🏠" }, { name: "강아지", icon: "🐶" }, { name: "배", icon: "⛵" },
  { name: "시계", icon: "⏰" }, { name: "안경", icon: "👓" }, { name: "고양이", icon: "🐱" }, { name: "닭", icon: "🐔" },
  { name: "수박", icon: "🍉" }, { name: "자동차", icon: "🚗" }, { name: "전화기", icon: "☎️" }, { name: "신발", icon: "👟" },
];
const ask = (n: number) => { const pick = shuffle(THINGS).slice(0, n + 2); return { show: pick.slice(0, n), choices: shuffle(pick) }; };

function Quick() {
  const [at, setAt] = useState(0);
  const n = at + 1;
  const [q, setQ] = useState(() => ask(1));
  const [step, setStep] = useState<"ready" | "look" | "pick" | "said">("ready");
  const [count, setCount] = useState(COUNT);
  const [idx, setIdx] = useState(0);
  const [chosen, setChosen] = useState<string[]>([]);
  const [right, setRight] = useState(0);
  // 1초마다 하나씩 세고, 다 세면 그림을 하나에 1초씩 차례로 보여 준 뒤 고르게 한다. 게임을 나가면 타이머도 멈춘다.
  useEffect(() => {
    if (at === LEVELS || (step !== "ready" && step !== "look")) return;
    const t = step === "ready"
      ? setTimeout(() => (count > 1 ? setCount(count - 1) : setStep("look")), 1000)
      : setTimeout(() => (idx + 1 < q.show.length ? setIdx(idx + 1) : setStep("pick")), LOOK);
    return () => clearTimeout(t);
  }, [step, count, idx, at, q]);
  const start = (level: number) => { setAt(level); setQ(ask(level + 1)); setCount(COUNT); setIdx(0); setChosen([]); setStep("ready"); };
  const seen = q.show.map((t) => t.name);
  const hits = chosen.filter((c) => seen.includes(c)).length;
  const ok = step === "said" && hits === n;
  const next = () => start(at + 1);
  // 다 맞히면 3초 뒤 다음 단계로 넘어간다
  useEffect(() => {
    if (!ok) return;
    const t = setTimeout(() => start(at + 1), AUTO);
    return () => clearTimeout(t);
  }, [ok, at]);
  if (at === LEVELS) return (
    <>
      <Status text={`${LEVELS}단계 가운데 ${right}단계를 다 맞히셨어요.`} good />
      <button className="btn main" onClick={() => { setRight(0); start(0); }}>다시 하기</button>
    </>
  );
  // 고른 그림을 다시 누르면 취소한다. 본 그림 수보다 많이 고를 수는 없다.
  const toggle = (name: string) => {
    if (step !== "pick") return;
    // 1단계는 그림이 하나라 누르면 바로 맞는지 본다
    if (n === 1) { setChosen([name]); setStep("said"); if (seen.includes(name)) setRight((r) => r + 1); return; }
    setChosen((c) => (c.includes(name) ? c.filter((x) => x !== name) : c.length < n ? [...c, name] : c));
  };
  const check = () => { if (step !== "pick" || chosen.length !== n) return; setStep("said"); if (hits === n) setRight((r) => r + 1); };
  const lastLevel = at + 1 === LEVELS;
  return (
    <>
      <p className="text-soft">{n}단계 / {LEVELS}단계 · 그림 {n}개를 하나에 1초씩 보여요</p>
      <div className="grid min-h-48 place-items-center rounded-3xl bg-white p-5 text-center">
        {step === "look" ? <div className="flex flex-col items-center gap-2"><span role="img" data-at={idx} aria-label={q.show[idx].name} className="text-[7rem] leading-none">{q.show[idx].icon}</span>{n > 1 ? <span className="text-soft">{idx + 1}번째 그림 / {n}개</span> : null}</div>
          : step === "ready" ? <div className="flex flex-col items-center gap-2"><p className="font-bold">곧 그림이 나와요. 잘 봐 두세요.</p><span aria-label={`${count}초 뒤`} className="text-[5rem] leading-none font-extrabold text-coral">{count}</span></div>
          : <p className="font-bold">{n > 1 ? `방금 본 그림 ${n}개를 모두 골라 주세요. 순서는 상관없어요.` : "방금 본 그림은 무엇이었나요?"}</p>}
      </div>
      {step === "pick" || step === "said" ? (
        <div className="grid grid-cols-3 gap-3">
          {q.choices.map((c) => {
            const on = chosen.includes(c.name);
            const look = step === "said" ? (seen.includes(c.name) ? "border-bark bg-sun text-ink" : on ? "border-coral bg-white text-ink" : "border-wheat bg-white text-umber opacity-55") : on ? "border-bark bg-sun text-ink" : "border-wheat bg-white text-umber";
            return (
              <button key={c.name} aria-pressed={on} disabled={step === "said"} onClick={() => toggle(c.name)}
                className={`flex min-h-28 flex-col items-center justify-center gap-1 rounded-2xl border-4 font-bold ${look}`}>
                <span aria-hidden="true" className="text-5xl leading-none">{c.icon}</span>{c.name}
              </button>
            );
          })}
        </div>
      ) : null}
      {step === "pick" && n > 1 ? <>
        <p className="text-center text-soft">{chosen.length} / {n}개 골랐어요</p>
        <button className="btn main" disabled={chosen.length !== n} onClick={check}>다 골랐어요</button>
      </> : null}
      {step === "said" ? <>
        <Status text={ok ? `다 맞았어요! 3초 뒤 ${lastLevel ? "결과를 보여 드려요" : "다음 단계로 넘어가요"}.` : `${n}개 가운데 ${hits}개 맞히셨어요. 본 그림: ${seen.join(", ")}`} good={ok} />
        <button className="btn main" onClick={next}>{lastLevel ? "결과 보기" : "다음 단계"}</button>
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
      {game === "marble" ? <Marbles /> : game === "hwatu" ? <Hwatu /> : game === "proverb" ? <Proverb /> : <Quick />}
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
