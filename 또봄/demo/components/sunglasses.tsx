import { kindOf, type Look } from "@/lib/options";

// 캐릭터마다 얼굴이 돌아선 방향, 눈, 귀가 달라 선글라스를 한 명씩 맞춘다. 상반신 높이를 100으로 보고 그림 왼쪽 위에서 잰 자리다. 그림을 바꾸면 다시 재야 한다.
// left·right: 알의 가운데 x·y와 너비·높이의 절반. bridge: 콧대 가운데의 y. arms: 다리가 시작하는 곳과 머리카락이나 귀 뒤로 들어가는 곳(x·y, x·y). tilt: 알이 기운 각도. rim: 테 굵기.
// 원래 안경을 쓴 캐릭터는 그 테, 콧대, 다리를 그대로 따라 그려 덮는다.
type Lens = readonly [number, number, number, number];
const FIT: Record<Look, { left: Lens; right: Lens; bridge: number; arms: Lens[]; tilt: number; rim: number }> = {
  grandma: { left: [24.1, 31.9, 7.8, 6.4], right: [43.2, 32.7, 7.2, 6.3], bridge: 30.3, arms: [[16.6, 29.6, 11.8, 29], [50.1, 30.7, 51.6, 30.7]], tilt: 3, rim: 1.1 },
  "grandma-classy": { left: [21.6, 29.9, 6.6, 5.6], right: [38.3, 30.7, 6.1, 5.6], bridge: 28.5, arms: [[15.3, 27.7, 11.6, 27.2], [44.1, 28.8, 45.4, 28.9]], tilt: 3, rim: 1.1 },
  "grandma-lively": { left: [31.4, 33.5, 7.1, 6.1], right: [48.6, 34.3, 6.6, 6], bridge: 32, arms: [[24.6, 31.4, 20.6, 30.8], [54.9, 32.4, 57, 32.3]], tilt: 3, rim: 1.1 },
  "grandma-trendy": { left: [21, 26.2, 5.9, 5.1], right: [35.8, 26.9, 5.5, 5.1], bridge: 25.1, arms: [[15.4, 24.4, 12.3, 23.7], [41, 25.2, 42, 25.3]], tilt: 3, rim: 1 },
  "grandma-hobby": { left: [22.6, 30.8, 6.8, 5.8], right: [39.1, 31.8, 6.2, 5.7], bridge: 29.4, arms: [[16.1, 28.8, 12.8, 28.2], [45, 30, 46.4, 30]], tilt: 4, rim: 1.1 },
  "grandma-steady": { left: [20.1, 29.6, 6.8, 5.7], right: [36, 30.4, 6.2, 5.6], bridge: 28.2, arms: [[13.6, 27.7, 9.8, 27.1], [41.9, 28.6, 43.2, 28.6]], tilt: 3, rim: 1.1 },
  grandpa: { left: [20.9, 29.3, 7.2, 6], right: [39.7, 27.5, 7.2, 5.9], bridge: 25.7, arms: [[14, 27, 12.4, 26.8], [46.6, 23.8, 52, 24.8]], tilt: -5, rim: 1.9 },
  "grandpa-classy": { left: [13.6, 29.3, 6.4, 5.4], right: [31.5, 28.8, 6.6, 5.6], bridge: 26.4, arms: [[7.4, 26.4, 6.2, 26.2], [37.8, 25.6, 43.4, 26.3]], tilt: -2, rim: 1.3 },
  "grandpa-lively": { left: [15.5, 28.4, 6.3, 6], right: [32.9, 26.5, 6.4, 6.1], bridge: 25.8, arms: [[9.4, 28, 7.9, 28.1], [39.1, 24.5, 45, 25.3]], tilt: -6, rim: 1.2 },
  "grandpa-trendy": { left: [11.4, 29.9, 6.1, 5.7], right: [28.3, 28.8, 6.4, 5.6], bridge: 26, arms: [[5.4, 27.2, 3.5, 26.8], [34.6, 25.6, 41.4, 25.8]], tilt: -4, rim: 1.8 },
  "grandpa-hobby": { left: [13.9, 27.2, 5.4, 4.9], right: [28, 26.7, 5.4, 4.9], bridge: 25.5, arms: [[8.6, 25.4, 7.5, 25.2], [33.2, 25.2, 37.8, 25.2]], tilt: -2, rim: 1.2 },
  "grandpa-steady": { left: [16, 26, 5.7, 5], right: [30.6, 25.7, 6, 5.1], bridge: 24.1, arms: [[10.4, 24.4, 9.4, 24.3], [36.3, 23.9, 39.6, 24.1]], tilt: -1, rim: 1.2 },
};

// 할머니는 바깥 위쪽이 살짝 올라간 둥근 알, 할아버지는 위가 평평하고 아래가 둥근 알이다. out은 바깥쪽 방향(왼쪽 알 -1, 오른쪽 알 1)이다.
const shape = (look: Look, [x, y, w, h]: Lens, out: number) => {
  const p = (a: number, b: number) => `${(x + out * a * w).toFixed(2)} ${(y + b * h).toFixed(2)}`;
  return kindOf(look) === "grandma"
    ? `M${p(-1, -0.12)}C${p(-1, -0.72)} ${p(-0.6, -0.98)} ${p(0, -1)}S${p(1.02, -1.12)} ${p(1.02, -0.4)}S${p(0.72, 1)} ${p(0.04, 1)}S${p(-1, 0.5)} ${p(-1, -0.12)}Z`
    : `M${p(-1, -0.3)}C${p(-1, -0.86)} ${p(-0.72, -1)} ${p(-0.1, -1.01)}S${p(1.02, -1.04)} ${p(1.02, -0.42)}S${p(0.74, 1)} ${p(0.06, 1)}S${p(-0.98, 0.5)} ${p(-1, -0.3)}Z`;
};

// 캐릭터 그림과 같은 크기로 겹치는 선글라스. ratio와 tall은 상반신 높이에 대한 그림의 너비와 높이다.
export function Sunglasses({ look, ratio, tall }: { look: Look; ratio: number; tall: number }) {
  const { left, right, bridge, arms, tilt, rim } = FIT[look];
  const id = `sun-${look}`;
  const [frame, shine, top, low] = kindOf(look) === "grandma" ? ["#6d2836", "#c27a86", "#341820", "#7a4a50"] : ["#33211a", "#8b6a55", "#17130f", "#4d4338"];
  const lenses = ([[left, -1], [right, 1]] as const).map(([lens, out]) => ({ lens, d: shape(look, lens, out), turn: `rotate(${tilt} ${lens[0]} ${lens[1]})` }));
  const [from, to] = [left[0] + left[2], right[0] - right[2]];
  const nose = `M${from - 0.3} ${bridge + 0.7 - tilt * 0.05}Q${(from + to) / 2} ${bridge - 0.7} ${to + 0.3} ${bridge + 0.7 + tilt * 0.05}`;
  return (
    <svg viewBox={`0 0 ${ratio * 100} ${tall * 100}`} preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-lens`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={top} stopOpacity=".97" /><stop offset=".45" stopColor={top} stopOpacity=".93" /><stop offset="1" stopColor={low} stopOpacity=".9" /></linearGradient>
        <radialGradient id={`${id}-glow`}><stop offset="0" stopColor="#fff" stopOpacity=".42" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
        {/* 다리는 끝에서 옅어져 머리카락이나 귀 뒤로 들어간다 */}
        {arms.map(([x1, y1, x2, y2], i) => <linearGradient key={i} id={`${id}-arm${i}`} gradientUnits="userSpaceOnUse" x1={x1} y1={y1} x2={x2} y2={y2}><stop offset=".72" stopColor={frame} /><stop offset="1" stopColor={frame} stopOpacity="0" /></linearGradient>)}
        <filter id={`${id}-soft`} x="-20%" y="-30%" width="140%" height="170%"><feGaussianBlur stdDeviation=".75" /></filter>
      </defs>
      {/* 볼과 콧등에 지는 그림자 */}
      <g filter={`url(#${id}-soft)`} transform="translate(.3 1.1)" fill="#5a2415" stroke="#5a2415" strokeWidth={rim} opacity=".42">
        {lenses.map(({ d, turn }) => <path key={d} d={d} transform={turn} />)}
        <path d={nose} fill="none" />
        {arms.map(([x1, y1, x2, y2]) => <path key={x1} d={`M${x1} ${y1}L${(x1 + x2) / 2} ${(y1 + y2) / 2}`} />)}
      </g>
      {arms.map(([x1, y1, x2, y2], i) => <path key={x1} d={`M${x1} ${y1}L${x2} ${y2}`} stroke={`url(#${id}-arm${i})`} strokeWidth={rim * 1.05} />)}
      {lenses.map(({ lens: [x, y, w, h], d, turn }) => (
        <g key={d} transform={turn}>
          <path d={d} fill={`url(#${id}-lens)`} />
          <ellipse cx={x - w * 0.3} cy={y - h * 0.42} rx={w * 0.48} ry={h * 0.26} fill={`url(#${id}-glow)`} transform={`rotate(-20 ${x - w * 0.3} ${y - h * 0.42})`} />
          <path d={d} fill="none" stroke={frame} strokeWidth={rim} />
          <path d={d} fill="none" stroke={shine} strokeWidth={rim * 0.24} opacity=".75" transform={`translate(${-rim * 0.1} ${-rim * 0.2})`} />
        </g>
      ))}
      <path d={nose} fill="none" stroke={frame} strokeWidth={rim} strokeLinecap="round" />
      <path d={nose} fill="none" stroke={shine} strokeWidth={rim * 0.24} opacity=".75" transform={`translate(0 ${-rim * 0.22})`} />
    </svg>
  );
}
