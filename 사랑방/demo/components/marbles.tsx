"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "@/components/ui";
import type { Best } from "@/lib/games";

// 과일 맞추기: 같은 과일 3개 이상을 가로나 세로 한 줄로 맞추면 사라지고 위에서 새 과일이 내려온다.
// 과일을 끌어서 옆 칸에 놓으면 자리가 바뀐다. 끌기가 어려운 분을 위해 과일을 누르고 바로 옆 과일을 눌러도 바뀐다.
// 맞는 줄이 안 생기면 되돌린다.
// 단계마다 제한시간 안에 목표 점수를 넘으면 "N단계 클리어!" 창을 띄우고 3초 뒤 다음 단계로 간다. 숫자는 써 보고 고칠 가정이다.
// 점수는 아직 저장하지 않는다.
const N = 5; // 5×5. 칸을 크게 하고 한 번에 볼 것을 줄인다.
// 단계는 끝이 없다. 단계마다 시간은 10초씩 줄어 30초에서 멈추고, 목표 점수는 100점씩 오른다. 시간 안에 목표를 못 넘으면 끝난다.
const STAGE = (r: number) => ({ time: Math.max(30, 90 - r * 10), goal: 200 + r * 100 }); // 5×5라 6×6보다 목표를 낮췄다. 가정이며 해 보고 조정한다.
const POINT = 10; // 과일 하나. 연달아 터지면 두 번째부터 2배, 3배로 센다.

// 과일 다섯 가지. 색과 함께 윤곽(하트, 서양배, 납작한 원, 반달 조각, 그물무늬 원)이 달라 색을 잘 구분하지 못해도 알아볼 수 있다.
// 순서가 곧 과일 번호다. 띠 동물 그림(public/games/marbles/)은 비교용으로 남겨 두었다.
const MARBLES = [{ name: "딸기" }, { name: "배" }, { name: "귤" }, { name: "수박" }, { name: "멜론" }];

type Board = number[];
const at = (r: number, c: number) => r * N + c;
const rand = () => Math.floor(Math.random() * MARBLES.length);
const sleep = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

// 가로나 세로로 같은 색이 3개 이상 이어진 칸을 모두 찾는다.
function matches(b: Board) {
  const hit = new Set<number>();
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    for (const [dr, dc] of [[0, 1], [1, 0]]) {
      if (r - dr >= 0 && c - dc >= 0 && b[at(r - dr, c - dc)] === b[at(r, c)]) continue; // 줄의 맨 앞에서만 센다
      let k = 1;
      while (r + dr * k < N && c + dc * k < N && b[at(r + dr * k, c + dc * k)] === b[at(r, c)]) k++;
      if (k >= 3 && b[at(r, c)] >= 0) for (let i = 0; i < k; i++) hit.add(at(r + dr * i, c + dc * i));
    }
  }
  return hit;
}
const swap = (b: Board, i: number, j: number) => { const n = [...b]; [n[i], n[j]] = [n[j], n[i]]; return n; };
const near = (i: number, j: number) => Math.abs(i - j) === N || (Math.abs(i - j) === 1 && Math.floor(i / N) === Math.floor(j / N));
// 움직여서 맞출 수 있는 곳이 하나라도 있는지
function movable(b: Board) {
  for (let i = 0; i < N * N; i++) for (const j of [i + 1, i + N]) if (j < N * N && near(i, j) && matches(swap(b, i, j)).size) return true;
  return false;
}
// 처음부터 맞춰진 줄이 없고, 움직일 곳은 있는 판을 만든다.
function fresh(): Board {
  for (;;) {
    const b: Board = [];
    for (let i = 0; i < N * N; i++) {
      const r = Math.floor(i / N), c = i % N;
      let m = rand();
      while ((c >= 2 && b[i - 1] === m && b[i - 2] === m) || (r >= 2 && b[i - N] === m && b[i - 2 * N] === m)) m = rand();
      b.push(m);
    }
    if (movable(b)) return b;
  }
}
// 사라진 칸(-1)은 위의 과일이 내려와 채우고, 맨 위는 새 과일로 채운다.
function drop(b: Board) {
  const n = [...b];
  for (let c = 0; c < N; c++) {
    const left = [];
    for (let r = N - 1; r >= 0; r--) if (n[at(r, c)] >= 0) left.push(n[at(r, c)]);
    for (let r = N - 1, k = 0; r >= 0; r--, k++) n[at(r, c)] = k < left.length ? left[k] : rand();
  }
  return n;
}

// 과일 그림. 눈이 편하도록 너무 진하지 않은 색에 부드러운 밤색 윤곽선을 쓴다.
const L = "#6b4a32"; // 윤곽선
const FRUITS: React.ReactNode[] = [
  // 딸기: 아래로 뾰족한 하트 모양, 노란 씨, 초록 꼭지
  <g key="strawberry">
    <path d="M24 44 C13 38 7 28 8.5 20 C10 13.5 17 12 24 14 C31 12 38 13.5 39.5 20 C41 28 35 38 24 44 Z" fill="#e45a50" stroke={L} strokeWidth="1.8" strokeLinejoin="round" />
    <path d="M14 20 C16 18 19 17.5 21 18" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="2.2" strokeLinecap="round" />
    <g fill="#ffe08a">{[[16, 24], [24, 22], [32, 24], [19, 30], [29, 30], [24, 36], [13, 27], [35, 27]].map(([x, y]) => <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="1" ry="1.5" />)}</g>
    <path d="M24 15 L17 9 L21.5 14 L14 13 L20.5 16.5 L24 14.5 L27.5 16.5 L34 13 L26.5 14 L31 9 Z" fill="#5fa04e" stroke={L} strokeWidth="1.4" strokeLinejoin="round" />
    <path d="M24 13 V7" stroke={L} strokeWidth="2" strokeLinecap="round" />
  </g>,
  // 배: 위가 좁고 아래가 둥근 모양, 연노랑 껍질에 작은 갈색 점, 꼭지와 잎
  <g key="pear">
    <path d="M24 9 C28.5 9 30.5 13 31 17 C31.5 21 39 24 39 32 C39 40 32 45 24 45 C16 45 9 40 9 32 C9 24 16.5 21 17 17 C17.5 13 19.5 9 24 9 Z" fill="#ecd27a" stroke={L} strokeWidth="1.8" strokeLinejoin="round" />
    <path d="M14 30 C14 26 16 24 18 23" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="2.4" strokeLinecap="round" />
    <g fill="#b08a48">{[[20, 20], [27, 22], [16, 34], [23, 30], [30, 33], [33, 28], [20, 39], [28, 40]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r=".9" />)}</g>
    <path d="M24 10 C24 7 25 5 26.5 3.5" fill="none" stroke={L} strokeWidth="2" strokeLinecap="round" />
    <path d="M26 6 C29 2.5 34 3 35.5 4.5 C33 7.5 29 8 26 6 Z" fill="#7cb35a" stroke={L} strokeWidth="1.3" strokeLinejoin="round" />
  </g>,
  // 귤: 옆으로 조금 납작한 주황색 원, 꼭지와 초록 잎
  <g key="tangerine">
    <ellipse cx="24" cy="28" rx="17" ry="14.5" fill="#f2903a" stroke={L} strokeWidth="1.8" />
    <path d="M12 25 C13 21 16 18.5 20 17.5" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="2.4" strokeLinecap="round" />
    <g fill="#d9731f" opacity=".7">{[[18, 30], [24, 34], [30, 30], [27, 24], [21, 24], [33, 35], [15, 35]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r=".9" />)}</g>
    <circle cx="24" cy="14.5" r="2" fill="#7a9a3a" stroke={L} strokeWidth="1.2" />
    <path d="M25 14 C28 9 34 8.5 37 10 C34 14 29 15 25 14 Z" fill="#6aa84f" stroke={L} strokeWidth="1.3" strokeLinejoin="round" />
  </g>,
  // 수박: 반달 모양 조각, 빨간 속, 흰 띠, 초록 껍질, 검은 씨
  <g key="watermelon">
    <path d="M2.5 13 H45.5 A21.5 21.5 0 0 1 2.5 13 Z" fill="#3f8f4a" stroke={L} strokeWidth="1.8" strokeLinejoin="round" />
    <path d="M5.5 13 H42.5 A18.5 18.5 0 0 1 5.5 13 Z" fill="#f4f1dc" />
    <path d="M8 13 H40 A16 16 0 0 1 8 13 Z" fill="#ec6a64" />
    <path d="M2.5 13 H45.5" stroke={L} strokeWidth="1.8" strokeLinecap="round" />
    <g fill="#3b2a20">{[[15, 18], [24, 17.5], [33, 18], [19.5, 23.5], [28.5, 23.5], [24, 29]].map(([x, y]) => <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="1.2" ry="1.8" />)}</g>
  </g>,
  // 멜론: 연초록 원에 흰 그물무늬, 위에 T자 꼭지
  <g key="melon">
    <circle cx="24" cy="27" r="16.5" fill="#a8cf78" stroke={L} strokeWidth="1.8" />
    <g fill="none" stroke="#f3f7e4" strokeWidth="1.3" strokeLinecap="round" opacity=".95">
      <path d="M12 20 C18 24 22 30 23 40 M20 12 C21 20 26 26 34 30 M30 12 C28 20 31 26 38 24 M10 30 C17 30 22 34 26 42 M34 36 C30 31 31 27 39 29" />
    </g>
    <path d="M14 22 C15 19 17.5 16.5 20.5 15.5" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M24 11 V7 M20.5 6.5 H27.5" stroke={L} strokeWidth="2.2" strokeLinecap="round" />
  </g>,
];
const Fruit = ({ m }: { m: number }) => (
  <svg viewBox="0 0 48 48" width="86%" height="86%" aria-hidden="true">{FRUITS[m]}</svg>
);

export default function Marbles() {
  const [started, setStarted] = useState(false);
  const [round, setRound] = useState(0);
  const [board, setBoard] = useState<Board>(fresh);
  const [pick, setPick] = useState<number>();
  const [gone, setGone] = useState<Set<number>>(new Set());
  const [left, setLeft] = useState(STAGE(0).time);
  const [score, setScore] = useState(0); // 이번 단계
  const [total, setTotal] = useState(0);
  const [said, setSaid] = useState("");
  const [wait, setWait] = useState(3); // 다음 단계까지 남은 초
  const [shut, setShut] = useState(false); // 게임 끝 창을 닫았는지
  const busy = useRef(false);
  // 끌고 있는 과일: 처음 누른 자리와 칸 크기. off는 화면에서 손가락을 따라 움직인 거리다.
  const drag = useRef<{ i: number; x: number; y: number; size: number } | null>(null);
  const [off, setOff] = useState<{ i: number; dx: number; dy: number }>();
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const { time, goal } = STAGE(round);
  // 내 최고 기록. 회원만 서버에 남고, 손님은 member가 false다. 불러오기 전에는 undefined다.
  const [mine, setMine] = useState<{ best: Best; member: boolean }>();
  const [saved, setSaved] = useState<"new" | "same" | "fail">(); // 이번 판을 남긴 결과
  const sent = useRef(false);
  useEffect(() => { api<{ best: Best; member: boolean }>("GET", "games/marble").then((d) => { if (alive.current) setMine(d); }, () => {}); }, []);

  const begin = (r: number) => {
    setRound(r); setBoard(fresh()); setPick(undefined); setGone(new Set()); setLeft(STAGE(r).time); setScore(0); setSaid(""); setWait(3); setShut(false); setSaved(undefined); sent.current = false; setStarted(true);
    if (r === 0) setTotal(0);
  };
  // 목표 점수를 넘으면 그 단계는 성공, 넘기 전에 시간이 0이 되면 끝난다.
  const state = !started ? "intro" : score >= goal ? "clear" : left === 0 ? "over" : "play";

  // 1초마다 남은 시간을 줄인다.
  useEffect(() => {
    if (state !== "play") return;
    const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [state]);
  // 게임이 끝나면 한 번만 기록을 보낸다. 더 높으면 서버가 내 최고 기록을 바꾼다.
  useEffect(() => {
    if (state !== "over" || sent.current || !mine?.member) return;
    sent.current = true;
    api<{ best: Best; fresh: boolean }>("POST", "games/marble", { score: total, stage: round + 1 }).then(
      (d) => { if (!alive.current) return; setMine({ best: d.best, member: true }); setSaved(d.fresh ? "new" : "same"); },
      () => { if (alive.current) setSaved("fail"); },
    );
  }, [state, mine, total, round]);
  // 단계를 깨면 창에서 3, 2, 1을 센 뒤 다음 단계를 시작한다.
  useEffect(() => {
    if (state !== "clear") return;
    const t = setTimeout(() => (wait > 1 ? setWait(wait - 1) : begin(round + 1)), 1000);
    return () => clearTimeout(t);
  }, [state, wait, round]);

  // 맞춘 줄을 지우고, 내려온 과일로 또 맞춰지면 이어서 지운다.
  const settle = async (b: Board) => {
    busy.current = true;
    for (let combo = 1; ; combo++) {
      const hit = matches(b);
      if (!hit.size) break;
      setGone(hit);
      await sleep(280);
      if (!alive.current) return;
      const gain = hit.size * POINT * combo;
      setScore((s) => s + gain);
      setTotal((s) => s + gain);
      setSaid(combo > 1 ? `연달아 ${combo}번! ${gain}점` : `${gain}점`);
      b = drop(b.map((m, i) => (hit.has(i) ? -1 : m)));
      setGone(new Set());
      setBoard(b);
      await sleep(220);
      if (!alive.current) return;
    }
    if (!movable(b)) { setBoard(fresh()); setSaid("움직일 곳이 없어서 과일을 섞었어요."); }
    busy.current = false;
  };

  const tap = (i: number) => {
    if (state !== "play" || busy.current) return;
    if (pick === undefined || pick === i) return setPick(pick === i ? undefined : i);
    if (!near(pick, i)) return setPick(i); // 붙어 있지 않으면 새로 고른 것으로 본다
    move(pick, i);
  };
  const move = async (a: number, i: number) => {
    const moved = swap(board, a, i);
    setPick(undefined);
    setBoard(moved);
    if (matches(moved).size) return settle(moved);
    // 맞는 줄이 안 생기면 잠깐 보여 주고 되돌린다
    busy.current = true;
    setSaid("맞는 줄이 없어서 되돌렸어요.");
    await sleep(350);
    if (!alive.current) return;
    setBoard(board);
    busy.current = false;
  };

  // 끌기: 가로나 세로 중 더 많이 움직인 쪽으로만, 한 칸까지만 따라간다. 판 끝 밖으로는 못 간다.
  const toward = (i: number, dx: number, dy: number) => {
    const r = Math.floor(i / N), c = i % N;
    if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? (c < N - 1 ? i + 1 : -1) : c > 0 ? i - 1 : -1;
    return dy > 0 ? (r < N - 1 ? i + N : -1) : r > 0 ? i - N : -1;
  };
  const down = (e: React.PointerEvent<HTMLButtonElement>, i: number) => {
    if (state !== "play" || busy.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { i, x: e.clientX, y: e.clientY, size: e.currentTarget.getBoundingClientRect().width };
  };
  const slide = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d) return;
    let dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (Math.abs(dx) >= Math.abs(dy)) dy = 0; else dx = 0;
    if (toward(d.i, dx, dy) < 0) dx = dy = 0;
    setOff({ i: d.i, dx: Math.max(-d.size, Math.min(d.size, dx)), dy: Math.max(-d.size, Math.min(d.size, dy)) });
  };
  const up = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    drag.current = null;
    setOff(undefined);
    if (!d || e.type === "pointercancel") return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 10) return tap(d.i); // 거의 안 움직였으면 누른 것으로 본다
    const to = toward(d.i, dx, dy);
    // 칸의 1/3 이상 끌어야 바뀐다. 손떨림으로 잘못 바뀌지 않게 한다.
    if (to >= 0 && Math.max(Math.abs(dx), Math.abs(dy)) >= d.size / 3 && state === "play" && !busy.current) move(d.i, to);
  };

  if (state === "intro") return (
    <>
      {mine ? (
        <p className="rounded-2xl bg-white px-4 py-3 text-center font-bold" aria-label="내 최고 기록">
          {mine.best ? <>내 최고 기록<br /><span className="text-[max(24px,1.6rem)] text-coral">{mine.best.stage}단계 · {mine.best.score.toLocaleString()}점</span></> : mine.member ? "아직 내 기록이 없어요. 한 판 하시면 남아요." : "가입하시면 내 최고 기록이 남아요."}
        </p>
      ) : null}
      <div className="flex flex-col gap-2 rounded-3xl bg-white p-5">
        <p>같은 과일 <b>3개</b>를 가로나 세로 한 줄로 맞추면 사라져요.</p>
        <p>과일을 <b>바로 옆 칸으로 끌어서 놓으면</b> 자리가 바뀌어요. 과일을 누르고 옆 과일을 눌러도 돼요.</p>
        <p>정해진 시간 안에 목표 점수를 넘으면 다음 단계로 가요. 단계는 끝이 없고, 올라갈수록 시간은 짧아지고 목표 점수는 높아져요.</p>
      </div>
      <button className="btn main" onClick={() => begin(0)}>시작하기</button>
    </>
  );

  const end = state === "over" ? `시간이 다 됐어요. ${round + 1}단계까지 오셨어요. 모두 ${total.toLocaleString()}점이에요.` : state === "clear" ? `${round + 1}단계 클리어!` : "";
  return (
    <>
      <div className="flex items-end justify-between gap-3">
        <p className="text-soft">{round + 1}단계 · {time}초<br />점수 {score} / 목표 {goal}</p>
        <p className={`text-right text-[max(28px,2rem)] leading-none font-extrabold ${left <= 10 && state === "play" ? "text-coral" : "text-ink"}`} aria-label={`남은 시간 ${left}초`}>{left}초</p>
      </div>
      <div className="h-3 overflow-hidden rounded-full bg-wheat" aria-hidden="true"><div className={`h-full rounded-full transition-[width] duration-1000 ease-linear ${left <= 10 ? "bg-coral" : "bg-sun"}`} style={{ width: `${(left / time) * 100}%` }} /></div>
      <p role="status" className={`min-h-[3.2rem] rounded-2xl px-4 py-3 text-center font-bold ${end && state !== "over" ? "bg-sun text-ink" : "bg-white text-umber"}`}>{end || said || "과일을 옆 칸으로 끌어 보세요."}</p>
      {/* 좁은 화면에서도 칸을 크게 하려고 판만 양옆 여백을 조금 줄인다(화면 끝에서 8px 띄움) */}
      {/* 판 위에서 끌 때는 화면이 위아래로 움직이지 않게 한다 */}
      <div className="-mx-3 grid touch-none grid-cols-5 gap-1.5 rounded-3xl border-2 border-[#eadfc8] bg-white p-1.5 select-none">
        {board.map((m, i) => (
          <button key={i} aria-label={`${Math.floor(i / N) + 1}줄 ${(i % N) + 1}칸 ${m >= 0 ? MARBLES[m].name : "빈칸"}`} aria-pressed={state === "play" && pick === i}
            onPointerDown={(e) => down(e, i)} onPointerMove={slide} onPointerUp={up} onPointerCancel={up}
            onClick={(e) => { if (e.detail === 0) tap(i); }} // 키보드로 누를 때. 손가락과 마우스는 위에서 처리한다.
            style={off?.i === i ? { transform: `translate(${off.dx}px, ${off.dy}px)` } : undefined}
            className={`grid aspect-square min-w-0 place-items-center rounded-2xl ${off?.i === i ? "relative z-10 scale-110 bg-butter shadow-lg" : "transition"} ${state === "play" && pick === i ? "relative z-10 bg-butter ring-4 ring-coral" : off?.i === i ? "" : "bg-[#f7f1e4]"} ${gone.has(i) ? "scale-50 opacity-0 duration-300" : "duration-150"}`}>
            {m >= 0 ? <Fruit m={m} /> : null}
          </button>
        ))}
      </div>
      {state === "over" ? <button className="btn main" onClick={() => begin(0)}>처음부터 다시 하기</button> : null}
      {state === "clear" ? (
        // 단계를 깨면 화면 가운데에 창을 띄우고 3초 뒤 다음 단계를 저절로 시작한다
        <div className="fixed inset-0 z-[60] grid place-items-center bg-ink/45 p-6">
          <div role="dialog" aria-modal="true" aria-labelledby="clear-title" className="flex w-full max-w-sm flex-col items-center gap-3 rounded-3xl bg-white p-6 text-center shadow-xl">
            <h2 id="clear-title" className="text-[max(28px,min(2.2rem,9vw))] leading-tight font-extrabold whitespace-nowrap text-ink">{round + 1}단계 클리어!</h2>
            <p>이번 단계 {score}점 · 모두 {total}점</p>
            <span aria-hidden="true" className="text-[5rem] leading-none font-extrabold text-coral">{wait}</span>
            <p className="font-bold" aria-live="polite">{wait}초 뒤 {round + 2}단계를 시작해요</p>
            <button className="btn main w-full" autoFocus onClick={() => begin(round + 1)}>바로 시작하기</button>
          </div>
        </div>
      ) : null}
      {state === "over" && !shut ? (
        // 시간이 다 되면 화면 가운데에 끝났다는 창을 띄운다. 닫으면 끝난 판과 아래 다시 하기 버튼이 보인다.
        <div className="fixed inset-0 z-[60] grid place-items-center bg-ink/45 p-6">
          <div role="dialog" aria-modal="true" aria-labelledby="over-title" className="flex w-full max-w-sm flex-col items-center gap-3 rounded-3xl bg-white p-6 text-center shadow-xl">
            <h2 id="over-title" className="text-[max(28px,min(2.2rem,9vw))] leading-tight font-extrabold whitespace-nowrap text-ink">게임 끝!</h2>
            <p>시간이 다 됐어요.<br /><b>{round + 1}단계</b>까지 오셨어요.</p>
            <p className="text-[max(32px,2.6rem)] leading-none font-extrabold whitespace-nowrap text-coral" aria-label={`모두 ${total.toLocaleString()}점`}>{total.toLocaleString()}점</p>
            {saved === "new" ? <p className="w-full rounded-2xl bg-butter px-4 py-2 font-extrabold" role="status"><span aria-hidden="true">🎉 </span>새 최고 기록!</p>
              : saved === "same" && mine?.best ? <p className="font-bold" role="status">내 최고 기록 {mine.best.stage}단계 · {mine.best.score.toLocaleString()}점</p>
              : saved === "fail" ? <p className="font-bold" role="status">기록을 남기지 못했어요.</p> : null}
            <button className="btn main w-full" autoFocus onClick={() => begin(0)}>다시 하기</button>
            <button className="btn line w-full" onClick={() => setShut(true)}>닫기</button>
          </div>
        </div>
      ) : null}
    </>
  );
}
