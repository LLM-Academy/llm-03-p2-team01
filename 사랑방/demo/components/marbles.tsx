"use client";
import { useEffect, useRef, useState } from "react";

// 구슬 맞추기: 같은 색 구슬 3개 이상을 가로나 세로 한 줄로 맞추면 사라지고 위에서 새 구슬이 내려온다.
// 구슬을 끌어서 옆 칸에 놓으면 자리가 바뀐다. 끌기가 어려운 분을 위해 구슬을 누르고 바로 옆 구슬을 눌러도 바뀐다.
// 맞는 줄이 안 생기면 되돌린다.
// 단계마다 제한시간 안에 목표 점수를 넘으면 "N단계 클리어!" 창을 띄우고 3초 뒤 다음 단계로 간다. 숫자는 써 보고 고칠 가정이다.
// 점수는 아직 저장하지 않는다.
const N = 6;
// 단계는 끝이 없다. 단계마다 시간은 10초씩 줄어 30초에서 멈추고, 목표 점수는 150점씩 오른다. 시간 안에 목표를 못 넘으면 끝난다.
const STAGE = (r: number) => ({ time: Math.max(30, 90 - r * 10), goal: 300 + r * 150 });
const POINT = 10; // 구슬 하나. 연달아 터지면 두 번째부터 2배, 3배로 센다.

// 색을 잘 구분하지 못해도 알아보도록 색마다 모양을 다르게 한다.
const MARBLES = [
  { name: "빨강 동그라미", color: "#d9402f", d: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z" },
  { name: "파랑 네모", color: "#2f6fd1", d: "M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z" },
  { name: "노랑 별", color: "#e5a400", d: "M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9z" },
  { name: "초록 세모", color: "#27925a", d: "M12 3l9.5 17h-19z" },
  { name: "보라 마름모", color: "#8a4fc6", d: "M12 2l9 10-9 10-9-10z" },
];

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
// 사라진 칸(-1)은 위의 구슬이 내려와 채우고, 맨 위는 새 구슬로 채운다.
function drop(b: Board) {
  const n = [...b];
  for (let c = 0; c < N; c++) {
    const left = [];
    for (let r = N - 1; r >= 0; r--) if (n[at(r, c)] >= 0) left.push(n[at(r, c)]);
    for (let r = N - 1, k = 0; r >= 0; r--, k++) n[at(r, c)] = k < left.length ? left[k] : rand();
  }
  return n;
}

const Shape = ({ m }: { m: number }) => (
  <svg viewBox="0 0 24 24" width="78%" height="78%" aria-hidden="true"><path d={MARBLES[m].d} fill={MARBLES[m].color} stroke="#fff" strokeWidth="1.2" strokeLinejoin="round" /></svg>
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
  const busy = useRef(false);
  // 끌고 있는 구슬: 처음 누른 자리와 칸 크기. off는 화면에서 손가락을 따라 움직인 거리다.
  const drag = useRef<{ i: number; x: number; y: number; size: number } | null>(null);
  const [off, setOff] = useState<{ i: number; dx: number; dy: number }>();
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const { time, goal } = STAGE(round);

  const begin = (r: number) => {
    setRound(r); setBoard(fresh()); setPick(undefined); setGone(new Set()); setLeft(STAGE(r).time); setScore(0); setSaid(""); setWait(3); setStarted(true);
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
  // 단계를 깨면 창에서 3, 2, 1을 센 뒤 다음 단계를 시작한다.
  useEffect(() => {
    if (state !== "clear") return;
    const t = setTimeout(() => (wait > 1 ? setWait(wait - 1) : begin(round + 1)), 1000);
    return () => clearTimeout(t);
  }, [state, wait, round]);

  // 맞춘 줄을 지우고, 내려온 구슬로 또 맞춰지면 이어서 지운다.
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
    if (!movable(b)) { setBoard(fresh()); setSaid("움직일 곳이 없어서 구슬을 섞었어요."); }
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
      <div className="flex flex-col gap-2 rounded-3xl bg-white p-5">
        <p>같은 색 구슬 <b>3개</b>를 가로나 세로 한 줄로 맞추면 사라져요.</p>
        <p>구슬을 <b>바로 옆 칸으로 끌어서 놓으면</b> 자리가 바뀌어요. 구슬을 누르고 옆 구슬을 눌러도 돼요.</p>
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
      <p role="status" className={`min-h-[3.2rem] rounded-2xl px-4 py-3 text-center font-bold ${end && state !== "over" ? "bg-sun text-ink" : "bg-white text-umber"}`}>{end || said || "구슬을 옆 칸으로 끌어 보세요."}</p>
      {/* 좁은 화면에서도 칸을 크게 하려고 판만 양옆 여백을 조금 줄인다(화면 끝에서 8px 띄움) */}
      {/* 판 위에서 끌 때는 화면이 위아래로 움직이지 않게 한다 */}
      <div className="-mx-3 grid touch-none grid-cols-6 gap-1 rounded-2xl bg-umber p-1 select-none">
        {board.map((m, i) => (
          <button key={i} aria-label={`${Math.floor(i / N) + 1}줄 ${(i % N) + 1}칸 ${m >= 0 ? MARBLES[m].name : "빈칸"}`} aria-pressed={state === "play" && pick === i}
            onPointerDown={(e) => down(e, i)} onPointerMove={slide} onPointerUp={up} onPointerCancel={up}
            onClick={(e) => { if (e.detail === 0) tap(i); }} // 키보드로 누를 때. 손가락과 마우스는 위에서 처리한다.
            style={off?.i === i ? { transform: `translate(${off.dx}px, ${off.dy}px)` } : undefined}
            className={`grid aspect-square min-w-0 place-items-center rounded-xl ${off?.i === i ? "relative z-10 bg-sun shadow-lg" : "transition"} ${state === "play" && pick === i ? "bg-sun ring-4 ring-coral" : off?.i === i ? "" : "bg-cream"} ${gone.has(i) ? "scale-50 opacity-0 duration-300" : "duration-150"}`}>
            {m >= 0 ? <Shape m={m} /> : null}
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
    </>
  );
}
