import Link from "next/link";

const TABS = [
  { href: "/today", label: "오늘의 고민", d: "M4 6h20v13H13l-6 5v-5H4z" },
  { href: "/festival", label: "노래잔치", d: "M10 21V6l13-2v14M10 21a3.5 3 0 1 1-7 0 3.5 3 0 0 1 7 0zM23 18a3.5 3 0 1 1-7 0 3.5 3 0 0 1 7 0z" },
  { href: "/memory", label: "옛날 사진", d: "M4 6h20v16H4zM4 19l6-6 5 5 3-3 6 5M18 11h.01" },
];

// 배너와 상관없이 각 화면으로 가는 한 줄 세 칸. 노래잔치가 끝나면 그 칸은 사라진다.
export default function HomeTabs({ festival }: { festival: boolean }) {
  const tabs = TABS.filter((t) => t.href !== "/festival" || festival);
  return (
    <nav aria-label="오늘의 이야기" className={`grid ${tabs.length === 3 ? "grid-cols-3" : "grid-cols-2"} gap-2`}>
      {tabs.map((t) => (
        <Link key={t.href} href={t.href} className="flex min-h-20 min-w-0 flex-col items-center justify-center gap-1 rounded-3xl bg-white px-0.5 py-3 shadow-[0_2px_10px_rgb(84_80_69/.08)] text-center text-[max(19px,min(.95rem,5vw))] leading-tight font-extrabold text-umber active:bg-butter">
          <span className="grid size-[60px] place-items-center rounded-full bg-sun text-ink"><svg width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={t.d} /></svg></span>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
