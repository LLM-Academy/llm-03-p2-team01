/* eslint-disable @next/next/no-img-element */
import { House, type Person } from "./ui";

// 가상 이웃을 위해 직접 그린 그림이다. 실제 사람의 사진이 아니다.
type Look = { bg: string; hill: string; hair: string; curly: boolean; top: string; collar: string; glasses?: boolean; hat?: string };
const LOOKS: Record<number, Look> = {
  1: { bg: "#ffe9ad", hill: "#ffcc00", hair: "#5b5350", curly: true, top: "#b0522a", collar: "#fff4dd" },
  2: { bg: "#fff1c4", hill: "#ffd95c", hair: "#d9d9d4", curly: false, top: "#5d6399", collar: "#ffffff", hat: "#8a6a45" },
  3: { bg: "#f3ead8", hill: "#d8c7a3", hair: "#8d8782", curly: true, top: "#8a6414", collar: "#fff4dd", glasses: true },
  4: { bg: "#efe9dd", hill: "#cdbf9f", hair: "#77736f", curly: false, top: "#2f7278", collar: "#ffffff", glasses: true },
  5: { bg: "#fff1c4", hill: "#ffbc00", hair: "#efeeea", curly: true, top: "#99506a", collar: "#ffffff" },
};
export const drawn = (id: number) => id in LOOKS;

function Drawing({ look: l }: { look: Look }) {
  return (
    <svg viewBox="0 24 340 232" preserveAspectRatio="xMidYMax slice" className="size-full" aria-hidden="true">
      <path d="M0 0h340v280H0z" fill={l.bg} />
      <circle cx="282" cy="56" r="26" fill="#fff" opacity=".7" />
      <path d="M0 210q80-70 170-24t170-30v124H0z" fill={l.hill} />
      <path d="M62 280q6-74 72-82h72q66 8 72 82z" fill={l.top} />
      <path d="M134 198l36 40 36-40-12-10h-48z" fill={l.collar} />
      <path d="M150 168h40v32q-20 20-40 0z" fill="#e3ab84" />
      {l.curly ? <g fill={l.hair}><circle cx="122" cy="104" r="26" /><circle cx="128" cy="74" r="28" /><circle cx="156" cy="54" r="29" /><circle cx="188" cy="54" r="29" /><circle cx="213" cy="75" r="28" /><circle cx="218" cy="104" r="26" /></g>
        : <path d="M112 118q-8-72 58-74 66 2 58 74l-12 4H124z" fill={l.hair} />}
      <circle cx="117" cy="124" r="11" fill="#eab892" /><circle cx="223" cy="124" r="11" fill="#eab892" />
      <path d="M119 106q0-34 51-34t51 34v22q-4 54-51 56-47-2-51-56z" fill="#f3c7a2" />
      {l.hat ? <><path d="M116 82q4-46 54-46t54 46z" fill={l.hat} /><path d="M100 80q70-16 140 0 4 12-8 12-62-14-124 0-12 0-8-12z" fill={l.hat} /></> : null}
      <circle cx="136" cy="146" r="9" fill="#ee9f83" opacity=".55" /><circle cx="204" cy="146" r="9" fill="#ee9f83" opacity=".55" />
      <g fill="none" stroke="#4a3a33" strokeWidth="4" strokeLinecap="round">
        <path d="M140 126q8-9 16 0M184 126q8-9 16 0M150 154q20 18 40 0" />
        <path d="M137 110q10-7 20-2M183 108q10-5 20 2" stroke={l.hair === "#efeeea" ? "#a59f98" : l.hair} />
        <path d="M126 136l-7 4M214 136l7 4" strokeWidth="2.5" opacity=".5" />
        {l.glasses ? <path d="M130 124a18 16 0 1 0 36 0 18 16 0 1 0-36 0zM174 124a18 16 0 1 0 36 0 18 16 0 1 0-36 0zM166 122q4-4 8 0" stroke="#3b3b3b" strokeWidth="3" /> : null}
      </g>
    </svg>
  );
}

// 본인이 올린 사진, 가상 이웃의 그림, 별명 표시 차례로 보여준다.
export default function Portrait({ who, photo }: { who: Person; photo: number | null }) {
  if (photo) return <img src={`/api/media/${photo}`} alt={`${who.nick} 님이 올린 사진`} draggable={false} className="size-full object-cover" />;
  if (drawn(who.id)) return <Drawing look={LOOKS[who.id]} />;
  return <span className="grid size-full place-items-center bg-butter"><House who={who} size={150} /></span>;
}
