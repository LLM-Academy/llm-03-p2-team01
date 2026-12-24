// 해 질 녘 부산 산동네와 광안대교. 불 켜진 창이 이웃의 이야기를 뜻한다.
const WALL = ["#e2725b", "#f3e6c8", "#5fb3b3", "#e8a93a", "#8fb8de", "#d98ba3"];
const ROWS = [
  { y: 96, w: 44, xs: [212, 262, 310, 356] },
  { y: 122, w: 52, xs: [118, 176, 236, 294, 350] },
  { y: 152, w: 60, xs: [-14, 52, 118, 186, 252, 320, 384] },
];
export default function Scene() {
  return (
    <svg viewBox="0 0 400 200" className="block w-full" aria-hidden="true">
      <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0c4a60" /><stop offset="1" stopColor="#e98f6f" /></linearGradient></defs>
      <rect width="400" height="200" fill="url(#sky)" />
      <circle cx="70" cy="108" r="24" fill="#ffd257" />
      <rect y="116" width="400" height="84" fill="#1b6f86" />
      <path d="M44 126h52M54 136h34M62 146h18" stroke="#ffd257" strokeWidth="3" strokeLinecap="round" opacity=".7" />
      <g stroke="#f7ece0" fill="none"><path d="M0 110h210" strokeWidth="3" /><path d="M40 66v60M130 66v60" strokeWidth="4" /><path d="M0 92Q20 88 40 68 85 132 130 68 158 100 200 104" strokeWidth="2" /><path d="M58 88v22M72 97v13M85 100v10M98 97v13M112 88v22" strokeWidth="1" /></g>
      <path d="M96 200Q190 90 300 74q60-8 100 4v122z" fill="#24584f" />
      {ROWS.map((r, i) => r.xs.map((x, j) => {
        const c = WALL[(i * 2 + j) % WALL.length];
        const h = 200 - r.y;
        const lit = (i + j) % 3 !== 1;
        return (
          <g key={`${i}-${j}`} transform={`translate(${x} ${r.y + (j % 2) * 5})`}>
            <path d={`M0 0h${r.w}v${h}H0z`} fill={c} />
            <path d={`M${r.w * 0.72} 0h${r.w * 0.28}v${h}H${r.w * 0.72}z`} fill="#08303f" opacity=".22" />
            <path d={`M-4 0h${r.w + 8}l-5-9H1z`} fill={j % 2 ? "#c3203a" : "#155e75"} />
            <rect x={r.w * 0.16} y="9" width={r.w * 0.38} height="14" rx="1.5" fill={lit ? "#ffe08a" : "#244e5c"} />
            <path d={`M${r.w * 0.35} 9v14`} stroke="#08303f" strokeWidth="1.5" />
          </g>
        );
      }))}
    </svg>
  );
}
