/* eslint-disable @next/next/no-img-element */
import { House, type Person } from "./ui";

// 가상 이웃에게 쓰는 스윗·다정형 캐릭터. 실제 사람의 사진이 아니다. 같은 그림을 쓰는 이웃은 바탕색으로 나눈다.
type Look = { art: "grandma" | "grandpa" | "grandma-classy" | "grandpa-hobby" | "grandpa-lively"; bg: string; hill: string };
const LOOKS: Record<number, Look> = {
  1: { art: "grandma", bg: "#ffe9ad", hill: "#ffcc00" },
  2: { art: "grandpa", bg: "#d5e6ea", hill: "#8fb7c0" },
  3: { art: "grandma", bg: "#dfe8d3", hill: "#a9c08d" },
  4: { art: "grandpa", bg: "#ffe9ad", hill: "#ffcc00" },
  5: { art: "grandma", bg: "#e6dff0", hill: "#b9a8d0" },
  10: { art: "grandma-classy", bg: "#f6dfd6", hill: "#e0a894" },
  11: { art: "grandpa-hobby", bg: "#dfe8d3", hill: "#a9c08d" },
  12: { art: "grandpa-lively", bg: "#d5e6ea", hill: "#8fb7c0" },
};
// 전신 그림은 허리 위만 보이게 크게 놓는다. [왼쪽, 위, 너비, 높이]
const FULL: Partial<Record<Look["art"], [number, number, number, number]>> = { "grandma-classy": [60, 20, 180, 481], "grandpa-hobby": [70, 20, 160, 488], "grandpa-lively": [42, 20, 215, 478] };
// 새 이웃 만나기에서 그림 대신 보여주는 가상 이웃의 사진(public/neighbor/번호.webp). Gemini로 만든 것이며 실제 사람이 아니다.
const FACES = [2, 4, 5];
export const drawn = (id: number) => id in LOOKS;

function Drawing({ look: l }: { look: Look }) {
  const full = FULL[l.art];
  return (
    <svg viewBox="0 0 300 300" className="size-full" aria-hidden="true">
      <path d="M0 0h300v300H0z" fill={l.bg} />
      <circle cx="250" cy="48" r="24" fill="#fff" opacity=".7" />
      <path d="M0 226q80-60 160-22t140-24v120H0z" fill={l.hill} />
      {full ? <image href={`/character/full/${l.art}.webp`} x={full[0]} y={full[1]} width={full[2]} height={full[3]} /> : l.art === "grandma" ? <image href="/character/grandma.webp" x="62" y="20" width="176" height="296" /> : <image href="/character/grandpa.webp" x="48" y="16" width="194" height="294" />}
    </svg>
  );
}

// 본인이 올린 사진, 가상 이웃의 사진(face일 때만)이나 그림, 별명 표시 차례로 보여준다. square면 별명 표시의 색을 자리 전체에 채운다.
export default function Portrait({ who, photo = who.photo, square, face }: { who: Person; photo?: number | null; square?: boolean; face?: boolean }) {
  if (photo) return <img src={`/api/media/${photo}`} alt={`${who.nick} 님이 올린 사진`} draggable={false} className="size-full object-cover" />;
  if (face && FACES.includes(who.id)) return <img src={`/neighbor/${who.id}.webp`} alt={`${who.nick} 님의 시연용 사진`} draggable={false} className="size-full object-cover" />;
  if (drawn(who.id)) return <Drawing look={LOOKS[who.id]} />;
  return <span className={`grid size-full place-items-center ${square ? "" : "bg-butter"}`}><House who={who} size={150} square={square} /></span>;
}
