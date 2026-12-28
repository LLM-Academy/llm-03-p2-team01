import { useRef, useState, type CSSProperties } from "react";
import type { Deco, Look } from "@/lib/options";
import { Decorated } from "./deco";
import { House, type Person } from "./ui";

export type Guest = Person & { look: Look | null; deco: Deco[] };

// 고른 캐릭터를 보여준다. 아직 고르지 않은 이웃은 별명 표시로 보여주고 성별을 짐작하지 않는다.
export const Figure = ({ who, size, bust }: { who: Guest; size: number; bust?: boolean }) =>
  who.look ? <Decorated look={who.look} deco={who.deco} size={size} bust={bust} /> : <House who={who} size={size * 0.7} />;

// 박수를 보내면 무대 양쪽 아래에서 솟구쳤다가 떨어지는 별, 하트, 리본, 색종이
const SHAPES = [
  "M10 0l3 7 7 .6-5.400 4.800 1.700 7.600-6.300-4-6.300 4 1.700-7.600L0 7.600 7 7z",
  "M10 19C2 13 0 9 0 5.500 0 2 2.500.5 5 .5c2.200 0 4 1.500 5 3.500 1-2 2.800-3.500 5-3.500 2.500 0 5 1.500 5 5C20 9 18 13 10 19z",
  "M3 3h14v14H3z",
];
const RIBBON = "M4 1q12 3 6 7t0 7q6 2 4 5";
const PETALS = Array.from({ length: 60 }, (_, i) => {
  const far = 30 + ((i * 47) % 230);
  return {
    left: i % 2 === 0, kind: (i >> 1) % 4, x: i % 2 ? -far : far, up: -(120 + ((i * 61) % 135)), size: 14 + ((i * 7) % 11), spin: ((i * 83) % 900) - 450,
    wait: (i % 3) * 0.35 + ((i * 13) % 10) / 50, long: 2.6 + ((i * 29) % 12) / 10,
    color: ["#ffcc00", "#ff5d7a", "#ffffff", "#ff9a3d", "#7fd6b0", "#8cc4ff", "#ffe27a"][i % 7],
  };
});
// 무대 위에서 피어나는 금빛 불꽃
const BLOOMS = [{ x: 17, y: 34, size: 120, wait: 0.2, c: "#ffd75a" }, { x: 83, y: 30, size: 130, wait: 0.7, c: "#ff9fb2" }, { x: 50, y: 24, size: 170, wait: 1.2, c: "#fff0b8" }];

// 노래가 끝나면 날리는 꽃가루. 자리와 빠르기를 고르게 흩어 둔다.
const CONFETTI = Array.from({ length: 44 }, (_, i) => ({
  left: (i * 37) % 100, top: (i * 53) % 90, wait: ((i * 29) % 44) / 32, long: 2.6 + ((i * 17) % 10) / 8,
  drift: ((i * 23) % 60) - 30, wide: 6 + (i % 3) * 3, tall: i % 4 ? 12 : 8, round: i % 4 === 0,
  color: ["#ffcc00", "#f3728a", "#6fc3a0", "#7db7ee", "#fff1c4", "#ff9a4d"][i % 6],
}));

// 손뼉 치는 두 손. 얼굴을 가리면 우는 것처럼 보이므로 얼굴 옆 아래에 그린다.
const Hands = ({ wait }: { wait: number }) => (
  <svg viewBox="0 0 64 44" width="38" height="26" className="absolute right-0 -bottom-1.5 rotate-6 overflow-visible" aria-hidden="true">
    <path d="M32 7V0M23 9l-4-6M41 9l4-6" stroke="#ffd75a" strokeWidth="3" strokeLinecap="round" />
    {["", "translate(64 0) scale(-1 1)"].map((t) => (
      <g key={t} transform={t}>
        <g className="clap" style={{ animationDelay: `${wait}s` }}>
          <path d="M8 44 13 33l11 5-3 6z" fill="#fff1c4" stroke="#8a5a3c" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M13 34c-2-6 0-11 4-14l7-9c2-3 6-1 5 2l-1 3c2-2 4 0 3 2v14c0 5-4 8-9 7z" fill="#f6cba6" stroke="#8a5a3c" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M28 16l-6 8M31 20l-6 7M31 26l-5 4" fill="none" stroke="#8a5a3c" strokeWidth="1.1" strokeLinecap="round" />
        </g>
      </g>
    ))}
  </svg>
);

// 윗막의 늘어진 주름 다섯 폭과 그 아래 금색 술
const SWAGS = [0, 80, 160, 240, 320];

// 무대. 공연장처럼 벨벳 커튼과 금색 장식을 두른다. 노래하는 분이 가운데 마이크 앞에 선다. act가 바뀌면 다음 분이 걸어 올라온다.
// party: 노래가 끝나 모두 환호하는 동안 꽃가루를 날린다.
export function Stage({ who, act, singing, petals, party }: { who: Guest | null; act: number; singing: boolean; petals: number; party: boolean }) {
  return (
    <div className="relative h-[276px] overflow-hidden bg-[#2a0a12]" role="img" aria-label={who ? `${who.nick} 님이 무대 위에 서 있어요` : "비어 있는 무대"}>
      <svg viewBox="0 0 400 240" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden="true">
        <defs>
          <linearGradient id="st-back" gradientUnits="userSpaceOnUse" x1="0" x2="26" spreadMethod="repeat"><stop offset="0" stopColor="#3d0d19" /><stop offset=".5" stopColor="#5e1626" /><stop offset="1" stopColor="#3d0d19" /></linearGradient>
          <linearGradient id="st-velvet" gradientUnits="userSpaceOnUse" x1="0" x2="17" spreadMethod="repeat"><stop offset="0" stopColor="#6d0f22" /><stop offset=".45" stopColor="#b3233d" /><stop offset=".65" stopColor="#8f1830" /><stop offset="1" stopColor="#6d0f22" /></linearGradient>
          <linearGradient id="st-swag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6d0f22" /><stop offset=".6" stopColor="#b3233d" /><stop offset="1" stopColor="#7d1429" /></linearGradient>
          <linearGradient id="st-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f9e6ae" /><stop offset=".5" stopColor="#d3a548" /><stop offset="1" stopColor="#94691f" /></linearGradient>
          <linearGradient id="st-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5a2f1a" /><stop offset="1" stopColor="#a5683a" /></linearGradient>
          <radialGradient id="st-glow" cx=".5" cy=".45" r=".5"><stop offset="0" stopColor="#ffe9b8" stopOpacity=".85" /><stop offset="1" stopColor="#ffe9b8" stopOpacity="0" /></radialGradient>
          <linearGradient id="st-beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff4d6" stopOpacity=".6" /><stop offset="1" stopColor="#fff4d6" stopOpacity=".08" /></linearGradient>
        </defs>
        <path d="M0 0h400v240H0z" fill="url(#st-back)" />
        <ellipse cx="200" cy="120" rx="150" ry="125" fill="url(#st-glow)" opacity={singing ? 1 : 0.6} />
        <path d="M0 186h400v54H0z" fill="url(#st-floor)" />
        <path d="M0 186h400" stroke="#d3a548" strokeWidth="1.5" />
        <path d="M168 186 128 240M232 186l40 54M136 186 56 240M264 186l80 54" stroke="#4a2513" strokeWidth="1" opacity=".5" />
        <path d="M176 0h48l72 214H104z" fill="url(#st-beam)" opacity={singing ? 1 : 0.55} />
        <ellipse cx="200" cy="212" rx="104" ry="17" fill="#ffe9b8" opacity=".55" />
        {/* 금색 끈으로 묶은 옆 커튼 */}
        {["", "translate(400 0) scale(-1 1)"].map((t) => (
          <g key={t} transform={t}>
            <path d="M0 0h92c0 70-22 112-52 136 14 26 20 60 22 104H0z" fill="url(#st-velvet)" />
            <path d="M92 0c0 70-22 112-52 136 14 26 20 60 22 104" fill="none" stroke="url(#st-gold)" strokeWidth="3" />
            <path d="M0 130q24 12 44 3" fill="none" stroke="url(#st-gold)" strokeWidth="7" strokeLinecap="round" />
            <circle cx="42" cy="136" r="6" fill="url(#st-gold)" /><path d="M37 143h10l4 26H33z" fill="url(#st-gold)" /><path d="M39 147l-2 20M42 147v20M45 147l2 20" stroke="#94691f" strokeWidth="1" />
          </g>
        ))}
        {SWAGS.map((x) => (
          <g key={x}>
            <path d={`M${x} 6h80q-6 38-40 38T${x} 6z`} fill="url(#st-swag)" />
            <path d={`M${x + 8} 8q10 22 32 23 22-1 32-23M${x + 18} 8q8 11 22 12 14-1 22-12`} fill="none" stroke="#5a0b1b" strokeWidth="1.6" opacity=".7" />
            <path d={`M${x} 6q6 38 40 38t40-38`} fill="none" stroke="#d3a548" strokeWidth="2.5" />
            <path d={`M${x + 1} 9q6 38 39 38t39-38`} fill="none" stroke="#e8c777" strokeWidth="5" strokeDasharray="1.6 1.6" />
          </g>
        ))}
        <path d="M0 0h400v9H0z" fill="url(#st-gold)" />
      </svg>
      {/* 노래하는 분의 얼굴을 가리지 않게 뒤에서 솟는다 */}
      {petals ? (
        <div key={`petals-${petals}`} aria-hidden="true">
          {BLOOMS.map((b) => (
            <svg key={b.x} viewBox="-50 -50 100 100" width={b.size} height={b.size} className="bloom absolute" style={{ left: `calc(${b.x}% - ${b.size / 2}px)`, top: `calc(${b.y}% - ${b.size / 2}px)`, animationDelay: `${b.wait}s` }}>
              {Array.from({ length: 16 }, (_, i) => <g key={i} transform={`rotate(${i * 22.5})`}><path d={i % 2 ? "M0-16V-34" : "M0-20V-43"} stroke={b.c} strokeWidth="2.4" strokeLinecap="round" /><circle cy={i % 2 ? -39 : -48} r="2" fill="#fff6d8" /></g>)}
            </svg>
          ))}
          {PETALS.map((p, i) => (
            <svg key={i} viewBox="0 0 20 20" width={p.size} height={p.size} className={`petal absolute bottom-2 ${p.left ? "left-1" : "right-1"}`} style={{ "--x": `${p.x}px`, "--up": `${p.up}px`, "--spin": `${p.spin}deg`, animationDelay: `${p.wait}s`, animationDuration: `${p.long}s` } as CSSProperties}>
              {p.kind === 3 ? <path d={RIBBON} fill="none" stroke={p.color} strokeWidth="3" strokeLinecap="round" /> : <path d={SHAPES[p.kind]} fill={p.color} />}
            </svg>
          ))}
        </div>
      ) : null}
      {who ? (
        <div key={`act-${act}`} className="climb absolute inset-x-0 bottom-[26px] flex justify-center">
          <div className={singing ? "sway" : ""}><Figure who={who} size={220} /></div>
        </div>
      ) : null}
      <svg viewBox="0 0 60 150" width="54" height="135" className="absolute bottom-5 left-1/2 -translate-x-[92px]" aria-hidden="true">
        <path d="M30 44v100" stroke="#94691f" strokeWidth="5" /><path d="M29 44v100" stroke="#f0d48c" strokeWidth="2" />
        <rect x="17" y="5" width="26" height="38" rx="12" fill="#c9ccd3" stroke="#6b6f7a" strokeWidth="2.5" />
        <path d="M24 8v32M30 6v36M36 8v32" stroke="#6b6f7a" strokeWidth="1.8" /><path d="M16 24h28" stroke="#d3a548" strokeWidth="5" />
      </svg>
      <svg viewBox="0 0 400 34" preserveAspectRatio="xMidYMax slice" className="absolute inset-x-0 bottom-0 h-[34px] w-full" aria-hidden="true">
        <path d="M0 26h400v8H0z" fill="#b98a35" /><path d="M0 26h400v2.5H0z" fill="#f3dc9d" />
      </svg>
      {party ? (
        <div aria-hidden="true">
          {CONFETTI.map((c, i) => <span key={i} className="confetti absolute" style={{ left: `${c.left}%`, top: `${c.top}%`, width: c.wide, height: c.tall, borderRadius: c.round ? "50%" : 2, background: c.color, animationDelay: `${c.wait}s`, animationDuration: `${c.long}s`, "--drift": `${c.drift}px` } as CSSProperties} />)}
          <span className="cheer absolute bottom-3 left-3 -rotate-6 rounded-2xl bg-white px-3 py-1 text-[1.25rem] font-extrabold text-umber">짝짝짝!</span>
          <span className="cheer absolute right-3 bottom-3 rotate-6 rounded-2xl bg-honey px-3 py-1 text-[1.25rem] font-extrabold text-umber">와아!</span>
        </div>
      ) : null}
    </div>
  );
}

// 객석. 이번 잔치에 들어온 이웃과 나만 앉는다. 한 화면에 네 명씩 보이고, 더 있으면 옆으로 밀거나 버튼을 눌러 넘긴다. party이면 모두 손뼉을 치며 들썩인다.
export function Seats({ me, others, cheer, party }: { me: Guest | null; others: Guest[]; cheer: number; party: boolean }) {
  const row = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  const all = [...(me ? [me] : []), ...others];
  const check = () => { const r = row.current; if (r) setEdge({ start: r.scrollLeft < 8, end: r.scrollLeft + r.clientWidth > r.scrollWidth - 8 }); };
  const turn = (way: number) => row.current?.scrollBy({ left: way * (row.current.clientWidth + 8), behavior: "smooth" });
  return (
    <section aria-label="객석" className="bg-[#2a0a12] px-4 pb-8 text-white">
      <ul ref={row} onScroll={check} className={`flex snap-x snap-mandatory gap-2 overflow-x-auto [scrollbar-width:none] ${all.length < 4 ? "justify-center" : ""}`}>
        {all.map((g, i) => (
          <li key={g.id} className="relative flex w-[calc((100%-1.5rem)/4)] min-w-[3.1rem] shrink-0 snap-start flex-col items-center">
            <div key={g === me ? cheer : 0} className={`flex h-[84px] w-full items-start justify-center overflow-hidden pt-4 ${party ? "hooray" : g === me && cheer ? "cheer" : ""}`} style={party ? { animationDelay: `${(i % 4) * 0.12}s` } : undefined}><Figure who={g} size={100} bust /></div>
            {party ? <div className="absolute inset-x-0 top-0 h-[84px]"><Hands wait={(i % 4) * 0.09} /></div> : null}
            <p className={`w-full rounded-t-xl px-1 py-1 text-center leading-tight font-bold ${g === me ? "border-t-2 border-gold bg-gold text-ink" : "border-t-2 border-[#d3a548] bg-[#7d1429]"}`}>{g === me ? "나" : g.nick}</p>
          </li>
        ))}
      </ul>
      {all.length > 4 ? (
        <div className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(min(6.5rem,100%),1fr))] gap-3">
          {([["이전 관객", -1, edge.start], ["다음 관객", 1, edge.end]] as const).map(([name, way, off]) => <button key={name} type="button" disabled={off} onClick={() => turn(way)} className="btn border-2 border-[#d3a548] bg-[#5e1626] px-2! text-white disabled:opacity-45">{name}</button>)}
        </div>
      ) : null}
    </section>
  );
}
