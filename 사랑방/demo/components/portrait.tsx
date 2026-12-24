/* eslint-disable @next/next/no-img-element */
import { House, type Person } from "./ui";

// 가상 이웃에게 쓰는 스윗·다정형 캐릭터. 실제 사람의 사진이 아니다. 같은 그림을 쓰는 이웃은 바탕색으로 나눈다.
type Look = { art: "grandma" | "grandpa"; bg: string; hill: string };
const LOOKS: Record<number, Look> = {
  1: { art: "grandma", bg: "#ffe9ad", hill: "#ffcc00" },
  2: { art: "grandpa", bg: "#d5e6ea", hill: "#8fb7c0" },
  3: { art: "grandma", bg: "#dfe8d3", hill: "#a9c08d" },
  4: { art: "grandpa", bg: "#ffe9ad", hill: "#ffcc00" },
  5: { art: "grandma", bg: "#e6dff0", hill: "#b9a8d0" },
};
export const drawn = (id: number) => id in LOOKS;

function Drawing({ look: l }: { look: Look }) {
  return (
    <svg viewBox="0 0 300 300" className="size-full" aria-hidden="true">
      <path d="M0 0h300v300H0z" fill={l.bg} />
      <circle cx="250" cy="48" r="24" fill="#fff" opacity=".7" />
      <path d="M0 226q80-60 160-22t140-24v120H0z" fill={l.hill} />
      {l.art === "grandma" ? <image href="/character/grandma.webp" x="62" y="20" width="176" height="296" /> : <image href="/character/grandpa.webp" x="48" y="16" width="194" height="294" />}
    </svg>
  );
}

// 본인이 올린 사진, 가상 이웃의 그림, 별명 표시 차례로 보여준다.
export default function Portrait({ who, photo }: { who: Person; photo: number | null }) {
  if (photo) return <img src={`/api/media/${photo}`} alt={`${who.nick} 님이 올린 사진`} draggable={false} className="size-full object-cover" />;
  if (drawn(who.id)) return <Drawing look={LOOKS[who.id]} />;
  return <span className="grid size-full place-items-center bg-butter"><House who={who} size={150} /></span>;
}
