"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import type { Deco, Look } from "@/lib/options";
import { ENVELOPE, isHere, Loading, useApi, useBackClose } from "./ui";

export type Me = { id: number; nick: string; admin: boolean; interests: string[]; relation: string[]; gu: string | null; showGu: boolean; recommend: boolean; photo: number | null; speech: boolean; tidyLetter: boolean; talk: boolean; agreed: boolean; verified: boolean; idOff: boolean; idState: "pending" | "verified" | "retry" | null; look: Look | null; deco: Deco[] };
type Session = { me: Me | null; unread: { news: number; letters: number; requests: number }; users: { id: number; nick: string }[]; open: boolean; idOff: boolean };
const Ctx = createContext<{ me: Me; guest: boolean; users: Session["users"]; open: boolean; refresh: () => void; setStep: (s: { close: () => void } | null) => void; setDrafts: (f: (n: number) => number) => void }>(null!);
export const useMe = () => useContext(Ctx);

// 한 화면 안에서 단계가 열려 있을 때, 맨 위의 '뒤로'와 휴대폰 뒤로 가기가 화면을 나가지 않고 그 단계만 닫게 한다.
export function useBack(on: boolean, close: () => void) {
  const { setStep } = useMe();
  const dismiss = useBackClose(on, close);
  useEffect(() => {
    if (!on) return;
    setStep({ close: dismiss });
    return () => setStep(null);
  }, [on, setStep, dismiss]);
  return dismiss;
}

// 쓰던 글, 녹음, 고른 사진이 있다고 알린다. 있는 동안 '뒤로'를 누르면 지우기 전에 한 번 묻는다.
export function useDraft(on: boolean) {
  const { setDrafts } = useMe();
  useEffect(() => {
    if (!on) return;
    setDrafts((n) => n + 1);
    return () => setDrafts((n) => n - 1);
  }, [on, setDrafts]);
}

// 가입하지 않은 손님이 쓰는 이름표. 손님은 아래 화면만 볼 수 있다.
const GUEST: Me = { id: 0, nick: "손님", admin: false, interests: [], relation: [], gu: null, showGu: false, recommend: false, photo: null, speech: false, tidyLetter: false, talk: false, agreed: false, verified: false, idOff: false, idState: null, look: null, deco: [] };
// 사람과 만나지 않는 화면. 나머지(이웃 만나기, 친구, 편지함, 이야기방, 노래잔치 등)는 누르면 가입 화면으로 간다.
const GUEST_PATHS = ["/", "/buddy", "/games", "/scam", "/onboarding"];

const NAV = [
  { href: "/", label: "홈", d: "M4 14 14 5l10 9v10H4zM11 24v-7h6v7" },
  { href: "/friends", label: "친구", d: "M10 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM3 24c0-5 3-8 7-8s7 3 7 8M19 13a3.5 3.5 0 1 0-1-6.8M20 16c3 .5 5 3 5 8" },
  { href: "/letters", label: "편지함", d: ENVELOPE },
];
const LINES = "M5 8h18M5 14h18M5 20h18M10 5.5v5M18 11.5v5M12 17.5v5";
const LAST = { member: { href: "/settings", label: "설정", d: LINES }, admin: { href: "/admin", label: "운영", d: LINES } };

// 안쪽 화면에서 '뒤로'를 누르면 가는 곳. 글, 이웃, 편지는 바로 앞에 보던 화면으로 간다.
const UP: Record<string, string> = { "/buddy": "/", "/meet": "/", "/games": "/", "/memory": "/", "/festival": "/", "/scam": "/", "/inbox": "/", "/care": "/settings", "/book": "/settings" };
const upFrom = (path: string, before?: string) => UP[path] ?? (path.startsWith("/posts/") ? (before ?? "/memory") : path.startsWith("/people/") ? (before ?? "/memory") : path.startsWith("/letters/") ? (before ?? "/letters") : path === "/verify" ? (before ?? "/") : undefined);

// 홈 오른쪽 위의 알림. 새 답장이 오면 숫자가 뜬다.
const Bell = ({ count }: { count: number }) => (
  <Link href="/inbox" className="flex min-h-14 shrink-0 items-center gap-1 pl-3 font-bold">
    <svg width="26" height="26" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d="M14 4a7 7 0 0 0-7 7v5l-2.5 4h19L21 16v-5a7 7 0 0 0-7-7zM11 23.5a3 3 0 0 0 6 0" /></svg>
    내 소식
    {count ? <span className="min-w-6 rounded-full bg-coral px-1.5 text-center text-[.95rem] leading-snug text-white">{count}<span className="sr-only">개의 새 소식</span></span> : null}
  </Link>
);

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { data, error, reload } = useApi<Session>("session", 5000);
  const [step, setStep] = useState<{ close: () => void } | null>(null);
  const router = useRouter();
  const [drafts, setDrafts] = useState(0);
  const [leaving, setLeaving] = useState(false);
  if (leaving && !drafts) setLeaving(false);
  // 지나온 화면. 앞 화면으로 돌아가면 하나 줄인다.
  const [trail, setTrail] = useState([path]);
  if (trail.at(-1) !== path) setTrail(trail.at(-2) === path ? trail.slice(0, -1) : [...trail, path]);
  useEffect(() => { reload(); }, [path, reload]);
  // 누를 때 짧은 진동. 지원하지 않는 기기에서는 아무 일도 없다.
  useEffect(() => {
    const buzz = (e: MouseEvent) => { if ((e.target as Element).closest("button, a, summary, input[type=checkbox]")) navigator.vibrate?.(15); };
    document.addEventListener("click", buzz);
    return () => document.removeEventListener("click", buzz);
  }, []);
  // 시연용 배포: 링크를 새로 열면 가입 화면부터 보여준다. 거기서 가입하거나, 가입하지 않고 둘러본다.
  const first = !!data?.open && path !== "/onboarding" && !(data.me && path === "/demo") && !isHere();
  const gated = !first && !!data && !data.me && !GUEST_PATHS.includes(path);
  // 손님이 사람과 만나는 화면을 누르면 가입 화면으로 보낸다. 가입을 마치면 그 화면으로 돌아온다.
  useEffect(() => { if (first) router.replace("/onboarding"); else if (gated) router.replace(`/onboarding?next=${encodeURIComponent(path)}`); }, [first, gated, path, router]);
  if (!data || first || gated) return <Loading error={error} reload={reload} />;
  const { me, users } = data;
  const last = me?.admin ? LAST.admin : LAST.member;
  const joining = path === "/onboarding";
  // 봄이와 이야기하기, 내 소식, 새 이웃 만나기, 나의 인생 이야기, 솜뭉치 톡톡, 편지함의 대화창, 이야기방의 댓글 화면은 '뒤로'를 두지 않고 하단 메뉴로 나간다. 안쪽 단계를 열었을 때만 둔다.
  const bare = ["/buddy", "/inbox", "/meet", "/book", "/games"].includes(path) || path.startsWith("/letters/") || path.startsWith("/posts/");
  const up = joining || (bare && !step) ? undefined : upFrom(path, trail.at(-2));
  const arrow = <><svg width="14" height="24" viewBox="0 0 16 28" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M13 4 3 14l10 10" /></svg>뒤로</>;
  return (
    <div className="mx-auto flex min-h-dvh max-w-[30rem] flex-col bg-cream shadow-xl">
      {/* 서비스 이름은 홈에만, '뒤로'는 안쪽 화면에만 둔다. 하단 메뉴의 탭은 화면 제목이 바로 나온다.
          이야기방 목록도 맨 윗줄 없이 시작하고, 글을 쓰는 동안에만 '뒤로'가 나온다. */}
      {up && !(path === "/memory" && !step && !drafts) ? (
        // 놀이방과 봄이 화면은 배경이 맨 위까지 보이게 '뒤로'만 그 위에 띄운다.
        <header className={`${["/games", "/buddy"].includes(path) ? "fixed" : "sticky top-0 bg-cream"} z-10 flex px-5 py-2`}>
          {leaving ? (
            <div role="alert" className="flex w-full flex-col gap-3 rounded-2xl bg-butter p-4">
              <p className="font-bold">쓰시던 내용이 지워져요. 그만 쓰실까요?</p>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(6.8rem,100%),1fr))] gap-3">
                <button className="btn main px-2!" onClick={() => setLeaving(false)}>이어서 쓸게요</button>
                <button className="btn line px-2!" onClick={() => { setLeaving(false); if (step) step.close(); else router.push(up); }}>그만 쓸게요</button>
              </div>
            </div>
          ) : step || drafts ? <button className="btn line" onClick={() => { if (drafts) setLeaving(true); else step?.close(); }}>{arrow}</button> : <Link className="btn line" href={up}>{arrow}</Link>}
        </header>
      ) : joining || bare || (me && ["/friends", "/letters", "/settings", "/demo", "/admin", "/memory"].includes(path)) ? null : (
        <header className="flex flex-wrap items-center justify-between gap-x-2 bg-cream px-5 text-umber">
          <Link href="/" className="flex min-h-14 items-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.svg" alt="또봄" width={484} height={447} className="h-[2.6rem] w-auto" />
          </Link>
          {me && path === "/" ? <Bell count={data.unread.news} /> : null}
          {!me && path === "/" ? <Link href="/onboarding" className="flex min-h-14 shrink-0 items-center pl-3 font-bold underline underline-offset-4">가입하기</Link> : null}
        </header>
      )}
      <main className="flex grow flex-col">
        <Ctx value={{ me: me ?? { ...GUEST, idOff: data.idOff }, guest: !me, users, open: data.open, refresh: reload, setStep, setDrafts }}>{children}</Ctx>
      </main>
      {!joining ? (
        <nav aria-label="주요 메뉴" className={`sticky bottom-0 z-10 grid ${me ? "grid-cols-4" : "grid-cols-3"} overflow-hidden rounded-t-3xl border-t-2 border-line bg-white pb-[env(safe-area-inset-bottom)]`}>
          {/* 손님에게는 설정이 없다. 친구와 편지함을 누르면 가입 화면으로 간다. */}
          {(me ? [...NAV, last] : NAV).map((n) => {
            const on = n.href === "/" ? ["/", "/buddy", "/meet", "/games", "/memory", "/festival", "/welfare", "/scam", "/inbox", "/verify"].includes(path) || path.startsWith("/posts/") || path.startsWith("/people/") : path.startsWith(n.href) || (n === last && ["/care", "/book", "/meds", "/demo"].includes(path));
            const count = n.href === "/friends" ? data.unread.requests : n.href === "/letters" ? data.unread.letters : 0;
            return (
              <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined} className={`relative flex min-h-18 flex-col items-center justify-center gap-0.5 py-1 text-center text-[max(19px,min(1.425rem,7.4vw))] leading-tight font-bold ${on ? "bg-butter text-bark" : "text-soft"}`}>
                <svg width="34" height="34" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={n.d} /></svg>
                {n.label}
                {count ? <span className="absolute top-1 right-1 min-w-8 rounded-full bg-coral px-1.5 text-center text-[max(19px,min(1.425rem,6.5vw))] leading-snug text-white">{count}<span className="sr-only">{n.href === "/friends" ? "개의 친구 요청" : "통의 새 편지"}</span></span> : null}
              </Link>
            );
          })}
        </nav>
      ) : null}
    </div>
  );
}
