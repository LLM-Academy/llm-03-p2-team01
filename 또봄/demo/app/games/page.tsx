/* eslint-disable @next/next/no-img-element */
import Link from "next/link";

const TILE = "flex min-w-0 flex-1 flex-col items-center justify-center gap-3 rounded-3xl p-4 text-center text-[max(19px,min(1.5rem,8vw))] leading-tight font-extrabold shadow-[0_2px_10px_rgb(84_80_69/.08)]";
const Note = ({ children }: { children: string }) => <span className="mt-1 block text-[max(19px,min(1rem,5.5vw))] font-normal">{children}</span>;

// 놀이방: 혼자 즐기는 놀이 두 가지를 큰 칸으로 고른다. 두 칸이 화면을 채워 내리지 않아도 모두 보인다.
export default function Play() {
  return (
    <div className="page grow gap-3! pt-1! pb-4!">
      <h1>놀이방</h1>
      <Link href="/games/somtok" className={`${TILE} bg-sun text-ink active:bg-gold`}>
        <svg aria-hidden="true" viewBox="0 0 28 28" className="size-[min(5rem,13svh)]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 4.500h12a3.500 3.500 0 0 1 3.500 3.500v12a3.500 3.500 0 0 1-3.500 3.500H8A3.500 3.500 0 0 1 4.500 20V8A3.500 3.500 0 0 1 8 4.500zM9.500 9.500h.01M18.500 9.500h.01M14 14h.01M9.500 18.500h.01M18.500 18.500h.01" /></svg>
        <span>게임하기<Note>같은 동물 셋 맞추기</Note></span>
      </Link>
      <Link href="/games/card" className={`${TILE} border-2 border-wheat bg-white text-umber active:bg-butter`}>
        <span aria-hidden="true" className="flex">{["rose", "sea", "gold"].map((b, i) => <img key={b} src={`/cards/${b}.jpg`} alt="" className={`h-[min(6rem,14svh)] rounded-xl border-4 border-white object-cover shadow-md ${["-rotate-6", "z-[1] -mx-3", "rotate-6"][i]}`} />)}</span>
        <span>그림 만들기<Note>예쁜 배경에 글 넣기</Note></span>
      </Link>
    </div>
  );
}
