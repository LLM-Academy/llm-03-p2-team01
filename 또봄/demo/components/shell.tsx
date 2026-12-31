"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { useHomeFirst } from "./home-back";
import { PlaceAsk, placeAnswer, usePlaceRefresh } from "./place";
import { ENVELOPE, isHere, Loading, useApi } from "./ui";

export type Me = { id: number; nick: string; admin: boolean; interests: string[]; relation: string[]; gu: string | null; showGu: boolean; recommend: boolean; photo: number | null; speech: boolean; tidyLetter: boolean; talk: boolean; store: boolean; agreed: boolean; verified: boolean; idOff: boolean; noId: boolean; idState: "pending" | "verified" | "retry" | null; near: number | null };
type Session = { me: Me | null; unread: { news: number; letters: number; requests: number }; users: { id: number; nick: string }[]; open: boolean; idOff: boolean; storing: boolean; real?: boolean; invited?: boolean; agreed?: boolean };
const Ctx = createContext<{ me: Me; guest: boolean; users: Session["users"]; open: boolean; storing: boolean; real: boolean; refresh: () => void; setDrafts: (f: (n: number) => number) => void }>(null!);
export const useMe = () => useContext(Ctx);

// 쓰던 글, 녹음, 고른 사진이 있다고 알린다. 있는 동안 하단 메뉴를 누르면 지우기 전에 한 번 묻는다.
export function useDraft(on: boolean) {
  const { setDrafts } = useMe();
  useEffect(() => {
    if (!on) return;
    setDrafts((n) => n + 1);
    return () => setDrafts((n) => n - 1);
  }, [on, setDrafts]);
}

// 가입하지 않은 손님이 쓰는 이름표. 손님은 아래 화면만 볼 수 있다.
const GUEST: Me = { id: 0, nick: "손님", admin: false, interests: [], relation: [], gu: null, showGu: false, recommend: false, photo: null, speech: false, tidyLetter: false, talk: false, store: false, agreed: false, verified: false, idOff: false, noId: false, idState: null, near: null };
// 사람과 만나지 않는 화면. 나머지(이웃 만나기, 친구, 편지함, 이야기방 등)는 누르면 가입 화면으로 간다.
const GUEST_PATHS = ["/", "/buddy", "/games", "/scam", "/onboarding"];

const NAV = [
  { href: "/", label: "홈", d: "M4 14 14 5l10 9v10H4zM11 24v-7h6v7" },
  { href: "/friends", label: "친구", d: "M10 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM3 24c0-5 3-8 7-8s7 3 7 8M19 13a3.5 3.5 0 1 0-1-6.8M20 16c3 .5 5 3 5 8" },
  { href: "/letters", label: "편지함", d: ENVELOPE },
];
const LINES = "M5 8h18M5 14h18M5 20h18M10 5.5v5M18 11.5v5M12 17.5v5";
const LAST = { member: { href: "/settings", label: "설정", d: LINES }, admin: { href: "/admin", label: "운영", d: LINES } };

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
  const router = useRouter();
  const homing = useHomeFirst(path);
  const [drafts, setDrafts] = useState(0);
  const [leaving, setLeaving] = useState(""); // 쓰던 것이 있을 때 누른 메뉴의 주소
  if (leaving && !drafts) setLeaving("");
  useEffect(() => { reload(); }, [path, reload]);
  // 누를 때 짧은 진동. 지원하지 않는 기기에서는 아무 일도 없다.
  useEffect(() => {
    const buzz = (e: MouseEvent) => { if ((e.target as Element).closest("button, a, summary, input[type=checkbox]")) navigator.vibrate?.(15); };
    document.addEventListener("click", buzz);
    return () => document.removeEventListener("click", buzz);
  }, []);
  // 시연용 배포: 링크를 새로 열면 가입 화면부터 보여준다. 거기서 가입하거나, 가입하지 않고 둘러본다.
  const first = !!data?.open && path !== "/onboarding" && !(data.me && path === "/demo") && !isHere();
  // 실제 사용자를 받는 서버에는 손님이 없다. 초대받은 분은 가입부터 한다.
  const real = !!data?.real;
  const gated = !first && !!data && !data.me && !(real ? ["/onboarding"] : GUEST_PATHS).includes(path);
  // 손님이 사람과 만나는 화면을 누르면 가입 화면으로 보낸다. 가입을 마치면 그 화면으로 돌아온다.
  useEffect(() => { if (first) router.replace("/onboarding"); else if (gated && path !== "/in" && (!real || data?.agreed)) router.replace(`/onboarding?next=${encodeURIComponent(path)}`); }, [first, gated, path, router, real, data?.agreed]);
  const [answered, setAnswered] = useState(false); // 위치를 허용할지 이번에 대답하셨는지
  usePlaceRefresh(data?.me, answered || (!!data && placeAnswer() !== null), reload);
  if (path === "/in") return <div className="mx-auto flex min-h-dvh max-w-[30rem] flex-col bg-cream shadow-xl">{children}</div>;
  if (real && !data?.me && !data?.agreed) return (
    <div className="page mx-auto min-h-dvh max-w-[30rem] justify-center bg-cream shadow-xl">
      <div className="card"><h1>초대받은 분만 들어오실 수 있어요</h1><p>받으신 초대 링크를 다시 눌러 주세요. 링크를 못 찾으시면 보내 주신 분께 말씀해 주세요.</p></div>
    </div>
  );
  if (!data || first || gated || homing) return <Loading error={error} reload={reload} />;
  const { me, users } = data;
  const last = me?.admin ? LAST.admin : LAST.member;
  const bare = ["/onboarding", "/buddy"].includes(path); // 봄이와 말하는 두 화면에는 하단 메뉴를 두지 않는다
  // 앱을 처음 시작할 때 한 번만 여쭙는다.
  if (!answered && !bare && !me?.admin && placeAnswer() === null) return <div className="mx-auto flex min-h-dvh max-w-[30rem] flex-col bg-cream shadow-xl"><PlaceAsk onDone={() => setAnswered(true)} /></div>;
  return (
    <div className="mx-auto flex min-h-dvh max-w-[30rem] flex-col bg-cream shadow-xl">
      {/* 서비스 이름과 알림은 홈에만 둔다. '뒤로' 버튼은 하단 메뉴가 없는 봄이와 이야기하기에만 있다. 다른 화면은 하단 메뉴나 휴대폰 뒤로 가기로 나간다(사용자가 2026-12-30에 요청). */}
      {path === "/" ? (
        <header className="flex flex-wrap items-center justify-between gap-x-2 bg-cream px-5 text-umber">
          <Link href="/" className="flex min-h-14 items-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.svg" alt="또봄" width={484} height={447} className="h-[2.6rem] w-auto" />
          </Link>
          {me ? <Bell count={data.unread.news} /> : <Link href="/onboarding" className="flex min-h-14 shrink-0 items-center pl-3 font-bold underline underline-offset-4">가입하기</Link>}
        </header>
      ) : null}
      <main className="flex grow flex-col">
        <Ctx value={{ me: me ?? { ...GUEST, idOff: data.idOff }, guest: !me, users, open: data.open, storing: data.storing, real, refresh: reload, setDrafts }}>{children}</Ctx>
      </main>
      {leaving ? (
        <div role="alert" className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 flex flex-col gap-3 bg-butter p-4 shadow-[0_-6px_14px_rgb(84_80_69/.18)] after:absolute after:inset-x-0 after:top-full after:h-6 after:bg-butter">
          <p className="font-bold">쓰시던 내용이 지워져요. 그만 쓰실까요?</p>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(6.8rem,100%),1fr))] gap-3">
            <button className="btn main px-2!" onClick={() => setLeaving("")}>이어서 쓸게요</button>
            <button className="btn line px-2!" onClick={() => { setLeaving(""); router.push(leaving); }}>그만 쓸게요</button>
          </div>
        </div>
      ) : null}
      {!bare ? (
        <nav aria-label="주요 메뉴" className={`sticky bottom-0 z-10 grid ${me ? "grid-cols-4" : "grid-cols-3"} overflow-hidden rounded-t-3xl bg-white pb-[env(safe-area-inset-bottom)]`}>
          {/* 손님에게는 설정이 없다. 친구와 편지함을 누르면 가입 화면으로 간다. */}
          {(me ? [...NAV, last] : NAV).map((n) => {
            const on = n.href === "/" ? ["/", "/meet", "/games", "/memory", "/welfare", "/scam", "/inbox", "/verify"].includes(path) || path.startsWith("/posts/") || path.startsWith("/people/") : path.startsWith(n.href) || (n === last && ["/care", "/book", "/demo"].includes(path));
            const count = n.href === "/friends" ? data.unread.requests : n.href === "/letters" ? data.unread.letters : 0;
            return (
              <Link key={n.href} href={n.href} onClick={(e) => { if (drafts) { e.preventDefault(); setLeaving(n.href); } }} aria-current={on ? "page" : undefined} className={`relative flex min-h-18 flex-col items-center justify-center gap-0.5 py-1 text-center text-[max(19px,min(1.425rem,7.4vw))] leading-tight font-bold ${on ? "bg-butter text-bark" : "text-soft"}`}>
                <svg width="34" height="34" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={n.d} /></svg>
                {n.label}
                {count ? <span className="absolute top-0.5 left-[min(calc(50%+17px),calc(100%-28px))] min-w-[26px] rounded-full bg-coral px-[4px] text-center text-[max(19px,min(1rem,5.5vw))] leading-snug text-white">{count}<span className="sr-only">{n.href === "/friends" ? "개의 친구 요청" : "통의 새 편지"}</span></span> : null}
              </Link>
            );
          })}
        </nav>
      ) : null}
    </div>
  );
}
