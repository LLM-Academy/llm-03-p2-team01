// 새 편지가 담긴 봉투. 도톰한 흰 종이에 금빛 데이지 밀랍 도장을 찍은 모양이며, 외곽선 대신 그림자로 접힌 곳을 나타낸다.
// 편지함 목록과 대화창은 닫힌 그림(Sealed)을, 편지가 도착하는 화면은 같은 조각을 입체로 겹친 Cover를 쓴다. 경고에 쓰는 빨강은 쓰지 않는다.
const HINGE = 6; // 뚜껑이 접히는 줄의 높이
const LID = "M5.5 4H114.5q1.5 0 .5 1.2L64.5 45q-4.5 3.5-9 0L5 5.2q-1-1.2 .5-1.2Z";
const SIDES = "M4 5L57 45h6L116 5V78.5q0 1.5-1.5 1.5H5.5Q4 80 4 78.5Z";
const FOLD = "M4.5 79.5Q6 75.5 10 72.5L55.5 42q4.5-3 9 0L110 72.5q4 3 5.5 7-.5.5-1 .5H5.5q-.5 0-1-.5Z";
const turns = (n: number) => Array.from({ length: n }, (_, i) => (i * 360) / n);

const PAPER = ["#ffffff", "#fff8e6"], SHADE = "#b08a45", LINING = "#ffe48a"; // 종이의 밝은 곳과 어두운 곳, 접힌 곳의 그림자, 안감
const WAX = ["#ffe07a", "#f2b01e", "#b87a0c"]; // 밀랍의 빛 받는 곳, 가운데, 그늘
// 도장과 우표에 그리는 데이지
const Daisy = ({ x, y, r, color }: { x: number; y: number; r: number; color: string }) => (
  <g transform={`translate(${x} ${y}) scale(${r / 10})`} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    {turns(8).map((d) => <path key={d} d="M-1-2.8C-3.8-7.5-1.8-9.5 0-9.5S3.8-7.5 1-2.8" transform={`rotate(${d})`} />)}
    <circle r="2" fill={color} stroke="none" />
  </g>
);

// 손으로 눌러 찍어 가장자리가 고르지 않은 밀랍
const BLOB = `M${turns(72).map((d) => {
  const a = (d * Math.PI) / 180, r = 13.2 + 0.9 * Math.sin(5 * a + 0.6) + 0.6 * Math.sin(8 * a + 2) + 0.35 * Math.sin(3 * a);
  return `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
}).join("L")}Z`;
const Wax = () => {
  const [light, , dark] = WAX;
  return (
    <g transform="translate(60 44)" stroke="none">
      {[3, 2, 1].map((w) => <path key={w} d={BLOB} transform="translate(1 1.8)" fill={SHADE} stroke={SHADE} strokeWidth={w} opacity=".13" />)}
      <path d={BLOB} fill="url(#env-wax)" />
      <path d={BLOB} transform="scale(.93)" fill="none" stroke={light} strokeWidth=".7" opacity=".55" />
      <circle r="9.7" fill="url(#env-dent)" />
      <path d="M-9.7 0A9.7 9.7 0 0 1 0-9.7" fill="none" stroke={dark} strokeWidth=".9" strokeLinecap="round" opacity=".7" /><path d="M9.7 0A9.7 9.7 0 0 1 0 9.7" fill="none" stroke={light} strokeWidth=".9" strokeLinecap="round" opacity=".9" />
      <Daisy x={0.5} y={0.6} r={7} color={light} /><Daisy x={0} y={0} r={7} color={dark} />
      <path d="M-10.5-6.5A12.3 12.3 0 0 1-4-11.6" fill="none" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" opacity=".6" />
    </g>
  );
};
// grain이면 종이결을 입힌다. 작은 그림에는 보이지 않아 넣지 않는다.
const Sheet = ({ d, grain, tone = "paper" }: { d: string; grain?: boolean; tone?: string }) => <><path d={d} fill={`url(#env-${tone})`} />{grain ? <path d={d} fill="url(#env-grain)" stroke="none" /> : null}</>;
// 위에 놓인 종이의 부드러운 그림자
const Shade = ({ d, y }: { d: string; y: number }) => <g transform={`translate(0 ${y})`} fill="none" stroke={SHADE} strokeLinejoin="round">{[4.5, 3, 1.6].map((w) => <path key={w} d={d} strokeWidth={w} opacity=".08" />)}</g>;
const Art = ({ className, line = 0.4, children, ...size }: { className?: string; line?: number; width?: number; height?: number; children: React.ReactNode }) => (
  <svg className={className} {...size} viewBox="0 0 120 84" aria-hidden="true" stroke={SHADE} strokeOpacity=".45" strokeWidth={line} strokeLinejoin="round">
    <defs>
      <linearGradient id="env-paper" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stopColor={PAPER[0]} /><stop offset="1" stopColor={PAPER[1]} /></linearGradient>
      <linearGradient id="env-lid" x1=".2" y1="0" x2=".6" y2="1"><stop offset="0" stopColor={PAPER[1]} /><stop offset=".16" stopColor={PAPER[0]} /><stop offset="1" stopColor={PAPER[0]} /></linearGradient>
      <radialGradient id="env-wax" cx=".32" cy=".26" r=".85">{WAX.map((c, i) => <stop key={c} offset={i / 2} stopColor={c} />)}</radialGradient>
      <linearGradient id="env-dent" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={WAX[1]} /><stop offset="1" stopColor={WAX[0]} /></linearGradient>
      <pattern id="env-grain" patternUnits="userSpaceOnUse" width="40" height="40"><image href="/letter/paper.png" width="40" height="40" /></pattern>
      <clipPath id="env-clip"><rect x="4" y="4" width="112" height="76" rx="1.5" /></clipPath>
    </defs>
    {children}
  </svg>
);
type Part = { grain?: boolean };
// 편지가 꽂히는 앞쪽. 양옆 위로 아래쪽을 접어 올린다.
const Pocket = (p: Part) => <><Sheet {...p} d={SIDES} /><g clipPath="url(#env-clip)"><Shade d={FOLD} y={-0.6} /><Sheet {...p} d={FOLD} /></g></>;
const Lid = (p: Part) => <><g clipPath="url(#env-clip)"><Shade d={LID} y={1.4} /></g><Sheet {...p} d={LID} tone="lid" /><path d="M6 5.6L55.8 44.3q4.2 3.2 8.4 0L114 5.6" fill="none" stroke="#fff" strokeOpacity=".8" strokeWidth=".7" /><Wax /></>;
export const Sealed = ({ width = 132 }: { width?: number }) => (
  <Art width={width} height={width * 0.7} line={width < 100 ? 1.6 : 0.7} className="max-w-full shrink-0">
    <rect x="4" y="4" width="112" height="76" rx="1.5" fill="url(#env-paper)" /><Pocket grain={width >= 100} /><Lid grain={width >= 100} />
  </Art>
);

export const FOLDED = 0.88; // 봉투 너비에 대한 접힌 편지지의 너비
// 편지가 도착하는 화면의 입체 봉투. 움직임은 globals.css에 있다. fly이면 받는 사람을 적은 앞면으로 다가와 한 번 뒤집혀 앉는다.
// 바깥 상자(seat)는 움직이지 않아 편지지가 이어서 펼쳐질 자리를 잴 수 있다.
export function Cover({ seat, to, fly }: { seat: React.Ref<HTMLSpanElement>; to: string; fly: boolean }) {
  const face = "absolute inset-0 size-full overflow-visible";
  const board = "M5.5 4H114.5q1.5 0 1.5 1.5V78.5q0 1.5-1.5 1.5H5.5Q4 80 4 78.5V5.5Q4 4 5.5 4Z";
  return (
    <span ref={seat} className={`cover relative block h-[196px] w-[280px] max-w-full shrink-0 ${fly ? "fly" : ""}`} aria-hidden="true">
      <span className="ground fade" />
      <span className="env absolute inset-0 block">
        {/* 받는 사람을 적은 앞면. 다가올 때 보인다. */}
        <Art className={`front fade ${face}`}>
          <Sheet d={board} grain />
          <rect x="89" y="11" width="18" height="22" fill="#fffdf8" strokeWidth="1.2" strokeDasharray="1.4 1.2" /><rect x="91.5" y="13.5" width="13" height="17" fill={LINING} stroke="none" /><Daisy x={98} y={22} r={5} color={SHADE} />
          <g fill="none" strokeWidth=".9"><circle cx="79" cy="22" r="7.5" /><path d="M64 18.5q3-2 6 0t6 0t6 0M64 22q3-2 6 0t6 0t6 0M64 25.5q3-2 6 0t6 0t6 0" /></g>
          <text x="60" y="56" textAnchor="middle" fill="#2a2620" stroke="none" fontWeight="800" fontSize={Math.min(13, 88 / (to.length + 3))}>{to} 님께</text>
          <path d="M28 62H92" strokeWidth=".8" />
        </Art>
        <Art className={`fade ${face}`}><path d={board} fill={LINING} /><path d={board} fill="url(#env-grain)" /></Art>
        <span className="slip absolute top-1/2 left-1/2 rounded-lg border-2 border-line bg-[#fffdf8]" style={{ width: `${FOLDED * 100}%`, height: 64 }} />
        <Art className={`pocket fade ${face}`}><Pocket grain /></Art>
        <span className="flap absolute inset-0 block">
          <Art className={`lid fade ${face}`}><Lid grain /></Art>
          {/* 뚜껑 안쪽의 안감. 뒤집혀 보이므로 위아래를 바꿔 그린다. */}
          <Art className={`lining fade ${face}`}>
            <g transform={`translate(0 ${HINGE * 2}) scale(1 -1)`}><Sheet d={LID} grain /><path d="M13 7H107L62.5 41q-2.5 2-5 0Z" fill={LINING} stroke="none" /><path d="M13 7H107L62.5 41q-2.5 2-5 0Z" fill="url(#env-grain)" stroke="none" /></g>
          </Art>
        </span>
      </span>
    </span>
  );
}

// 편지가 도착하고 펼쳐지는 화면만 쓰는 봄 배경(목록, 대화창, 복지 소식은 글이 잘 보이게 무늬 없는 바탕을 쓴다): 밝은 노란빛 바탕에 옅은 나뭇잎 그림자와 아래 모서리의 노란 꽃. 움직이지 않고, 글이 놓이는 가운데는 비운다.
const LEAVES = [[16, 14, 60], [30, 8, -30], [40, 26, 70], [54, 16, -25], [62, 36, 75], [78, 26, -15], [84, 46, 80], [100, 40, 0], [104, 58, 55], [24, 40, 95], [30, 58, 80], [44, 56, 30]];
const Shadows = ({ className }: { className: string }) => (
  <svg className={`${className} absolute w-[52%] max-w-60 opacity-25 blur-[2px]`} viewBox="0 0 130 90" fill="#e8bf4a">
    <path d="M-6 4Q50 14 108 54M18 10Q24 40 38 66" fill="none" stroke="#e8bf4a" strokeWidth="2" />
    {LEAVES.map(([x, y, turn]) => <path key={`${x}${y}`} d="M0 0q8-8 20 0q-12 8-20 0" transform={`translate(${x} ${y}) rotate(${turn})`} />)}
  </svg>
);
const TWIGS = [-34, -20, -7, 6, 19, 33];
const Mist = ({ className }: { className: string }) => (
  <svg className={`${className} absolute bottom-6 h-32 w-28`} viewBox="0 0 112 128">
    {TWIGS.map((lean, i) => (
      <g key={lean} transform={`translate(30 132) rotate(${lean + 14}) scale(${1 - (i % 3) * 0.13})`}>
        <path d="M0 0Q3-50 0-104M1-46L-9-66M1-46L10-70M1-70L-7-88M1-70L9-92" fill="none" stroke="#8fb56a" strokeWidth="1.2" />
        {[[0, -106, 3.6], [-9, -68, 3.2], [10, -72, 3.6], [-7, -90, 3.2], [9, -94, 3], [-3, -98, 2.4], [4, -84, 2.6], [-13, -74, 2.4], [14, -78, 2.4], [-4, -58, 2.4]].map(([x, y, r]) => <g key={`${x}${y}`}><circle cx={x} cy={y} r={r * 1.5} fill="#ffd633" stroke="#efb71a" strokeWidth=".7" /><circle cx={x + 0.5} cy={y + 0.5} r={r / 2} fill="#fff1b0" /></g>)}
      </g>
    ))}
  </svg>
);
// 하단 메뉴의 둥근 모서리(1.5rem) 뒤까지 배경이 이어지게 그만큼 아래로 늘린다. 쓰는 화면은 아래 여백을 1.5rem 더 둔다.
export const SPRING = "relative isolate -mb-6 overflow-x-clip bg-linear-to-br from-[#fffef8] via-[#fff9df] to-[#ffefb0]";
// 아래에 버튼이나 글이 오는 화면에서는 꽃을 뺀다(plain).
export const Spring = ({ plain = false }: { plain?: boolean }) => (
  <span aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 block overflow-clip">
    <Shadows className="top-0 left-0" /><Shadows className="right-0 bottom-20 -scale-100" />
    {plain ? null : <><Mist className="left-0" /><Mist className="right-0 -scale-x-100" /></>}
  </span>
);
