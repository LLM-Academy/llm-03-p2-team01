import Link from "next/link";

const TABS = [
  { href: "/meet", label: "새 이웃 만나기", d: "M14 9a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM3 23c0-5 3-8 7-8s7 3 7 8M22 10v8M18 14h8" },
  { href: "/today", label: "오늘의 고민", d: "M4 6h20v13H13l-6 5v-5H4z" },
  { href: "/festival", label: "노래잔치", d: "M10 21V6l13-2v14M10 21a3.5 3 0 1 1-7 0 3.5 3 0 0 1 7 0zM23 18a3.5 3 0 1 1-7 0 3.5 3 0 0 1 7 0z" },
  { href: "/memory", label: "옛날 사진", d: "M4 6h20v16H4zM4 19l6-6 5 5 3-3 6 5M18 11h.01" },
];

// 홈 맨 위의 두 줄 두 칸. 운영자에게는 이웃 만나기가, 노래잔치가 끝나면 그 칸이 빠지고 마지막 칸이 넓어진다.
export default function HomeTabs({ festival, admin }: { festival: boolean; admin: boolean }) {
  const tabs = TABS.filter((t) => (t.href !== "/festival" || festival) && (t.href !== "/meet" || !admin));
  return (
    <nav aria-label="오늘의 이야기" className="grid grid-cols-2 gap-3">
      {tabs.map((t) => (
        <Link key={t.href} href={t.href} className="flex min-h-20 min-w-0 flex-col items-center justify-center gap-2 rounded-3xl bg-white px-1 py-4 shadow-[0_2px_10px_rgb(84_80_69/.08)] text-center text-[max(19px,min(1.1rem,6vw))] leading-tight font-extrabold text-umber active:bg-butter last:odd:col-span-2">
          <span className="grid size-[60px] place-items-center rounded-full bg-sun text-ink"><svg width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={t.d} /></svg></span>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
