import Link from "next/link";
import { BUDDY_IDS, KINDS } from "@/lib/options";
import Buddy from "./buddy";
import Portrait from "./portrait";

const FACES = [{ id: 2, nick: "정호", admin: false }, { id: 5, nick: "순자", admin: false }];

const TABS = [
  { href: "/meet", label: "새 이웃 만나기", d: "" }, // 진한 바탕과 이웃 얼굴로 눈에 띄게 한다
  { href: "/lounge", label: "고민방", d: "M4 6h20v13H13l-6 5v-5H4z" },
  { href: "/festival", label: "노래잔치", d: "M10 21V6l13-2v14M10 21a3.5 3 0 1 1-7 0 3.5 3 0 0 1 7 0zM23 18a3.5 3 0 1 1-7 0 3.5 3 0 0 1 7 0z" },
  { href: "/memory", label: "소통방", d: "M4 6h20v16H4zM4 19l6-6 5 5 3-3 6 5M18 11h.01" },
];

// 홈 맨 위의 한 칸, 두 칸, 두 칸. 운영자에게는 AI 말동무와 이웃 만나기가, 노래잔치가 끝나면 그 칸이 빠지고 마지막 칸이 넓어진다.
// 높이는 화면에서 윗줄과 하단 메뉴(합쳐서 8.6rem)를 뺀 만큼이라, 첫 화면이 다섯 칸으로 가득 찬다. 낮은 화면에서는 그림이 작아진다.
export default function HomeTabs({ festival, admin }: { festival: boolean; admin: boolean }) {
  const tabs = TABS.filter((t) => (t.href !== "/festival" || festival) && (t.href !== "/meet" || !admin));
  return (
    <nav aria-label="오늘의 이야기" className="grid min-h-[calc(100svh-8.6rem-env(safe-area-inset-bottom))] auto-rows-fr grid-cols-2 gap-3">
      {admin ? null : (
        <Link href="/buddy" className="col-span-2 flex min-w-0 items-center justify-center gap-4 rounded-3xl bg-sun px-4 py-2 text-ink shadow-[0_2px_10px_rgb(84_80_69/.08)] active:bg-gold">
          <span className="flex w-[min(180px,24svh,48%)] shrink-0" aria-hidden="true">{KINDS.map((k, i) => <Buddy key={k.id} id={BUDDY_IDS[k.id][0]} className={`w-[56%] shrink-0 ${i ? "-ml-[12%]" : ""}`} />)}</span>
          <span className="min-w-0 text-[max(19px,min(1.3rem,6.5vw))] leading-tight font-extrabold">AI와 이야기하기<span className="mt-1 block text-[max(19px,min(.95rem,5vw))] font-normal">AI 할머니, 할아버지</span></span>
        </Link>
      )}
      {tabs.map((t, i) => (
        <Link key={t.href} href={t.href} className={`flex min-w-0 flex-col items-center justify-center gap-[1.2svh] rounded-3xl px-1 py-2 shadow-[0_2px_10px_rgb(84_80_69/.08)] text-center text-[max(19px,min(1.2rem,6.5vw))] leading-tight font-extrabold ${i === tabs.length - 1 && i % 2 === 0 ? "col-span-2" : ""} ${t.d ? "bg-white text-umber active:bg-butter" : "bg-bark text-white active:bg-umber"}`}>
          {t.d ? <span className="grid size-[min(88px,10svh)] place-items-center rounded-full bg-sun text-ink"><svg width="50%" height="50%" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={t.d} /></svg></span>
            : <span className="flex w-full justify-center" aria-hidden="true">{FACES.map((f, i) => <span key={f.id} className={`aspect-square w-[min(80px,10svh,56%)] shrink-0 overflow-hidden rounded-full border-4 border-white ${i ? "-ml-[14%]" : ""}`}><Portrait who={f} photo={null} /></span>)}</span>}
          <span>{t.label}{t.d ? null : <span className="mt-1 block text-balance [@media(max-height:48em)]:hidden text-[max(19px,min(.95rem,5vw))] font-normal">사진 보며 친구 찾기</span>}</span>
        </Link>
      ))}
    </nav>
  );
}
