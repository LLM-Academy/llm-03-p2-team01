"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { WeatherBadge } from "./daily";
import { api, Confirm, enterAs, Loading, message, Problem, useApi } from "./ui";

export type Me = { id: number; nick: string; admin: boolean; interests: string[]; relation: string | null; talkTime: string | null; gu: string | null; showGu: boolean; age: string | null; showAge: boolean; recommend: boolean; photo: number | null; speech: boolean; tidy: boolean; talk: boolean };
type Session = { me: Me | null; unread: { news: number; requests: number }; users: { id: number; nick: string }[]; open: boolean };
const Ctx = createContext<{ me: Me; users: Session["users"]; open: boolean; refresh: () => void }>(null!);
export const useMe = () => useContext(Ctx);

const NAV = [
  { href: "/", label: "오늘", d: "M4 14 14 5l10 9v10H4zM11 24v-7h6v7" },
  { href: "/friends", label: "친구", d: "M10 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM3 24c0-5 3-8 7-8s7 3 7 8M19 13a3.5 3.5 0 1 0-1-6.8M20 16c3 .5 5 3 5 8" },
  { href: "/inbox", label: "내 소식", d: "M4 7h20v15H4zM4 8l10 8 10-8" },
];
const LINES = "M5 8h18M5 14h18M5 20h18M10 5.5v5M18 11.5v5M12 17.5v5";
const LAST = { member: { href: "/settings", label: "설정", d: LINES }, admin: { href: "/admin", label: "운영", d: LINES } };

// 안쪽 화면의 뒤로 가기. 사랑방 안에서 옮겨 온 경우 바로 전 화면으로, 링크로 바로 들어온 경우 그 화면이 속한 탭으로 간다.
// 휴대폰에 설치하면 브라우저 뒤로 버튼이 없어서 화면 안에 둔다.
const trail: string[] = [];
const parent = (path: string) => path.startsWith("/chats/") ? "/friends" : path.startsWith("/posts/") ? "/lounge" : path.startsWith("/buddy/") ? "/buddy" : ["/care", "/meds"].includes(path) ? "/settings" : "/";
function BackButton({ path }: { path: string }) {
  const router = useRouter();
  return (
    <button type="button" onClick={() => (trail.length > 1 ? router.back() : router.push(parent(path)))} className="flex min-h-14 min-w-14 items-center gap-1 pr-2 text-[1.2rem] font-extrabold">
      <svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M16 5 8 13l8 8" /></svg>
      뒤로
    </button>
  );
}

// 누구나 들어오는 시연용 배포에서만 보인다.
export const OpenNote = () => (useMe().open ? <p className="rounded-2xl bg-butter px-4 py-3 font-bold text-umber">누구나 볼 수 있는 시연용이에요. 실제 이름, 전화번호, 얼굴 사진은 넣지 마세요.</p> : null);

export function SubTabs() {
  const { me } = useMe();
  const path = usePathname();
  const tabs = [me.admin ? { href: "/admin", label: "운영 화면" } : { href: "/settings", label: "내 설정" }, { href: "/demo", label: "시연용" }];
  return (
    <nav aria-label="설정 메뉴" className="grid grid-cols-2 rounded-2xl bg-butter p-1">
      {tabs.map((t) => <Link key={t.href} href={t.href} aria-current={path === t.href ? "page" : undefined} className={`flex min-h-14 items-center justify-center rounded-xl px-2 text-center font-bold ${path === t.href ? "bg-bark text-white" : "text-bark"}`}>{t.label}</Link>)}
    </nav>
  );
}

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { data, error, reload } = useApi<Session>("session", 5000);
  const [problem, setProblem] = useState("");
  useEffect(() => { reload(); }, [path, reload]);
  // 지나온 화면을 적어 둔다. 바로 전 화면으로 돌아오면 한 칸 지운다.
  useEffect(() => { if (trail.at(-2) === path) trail.pop(); else if (trail.at(-1) !== path) trail.push(path); }, [path]);
  // 누를 때 짧은 진동. 지원하지 않는 기기에서는 아무 일도 없다.
  useEffect(() => {
    const buzz = (e: MouseEvent) => { if ((e.target as Element).closest("button, a, summary, input[type=checkbox]")) navigator.vibrate?.(15); };
    document.addEventListener("click", buzz);
    return () => document.removeEventListener("click", buzz);
  }, []);
  const enter = (id: number) => enterAs(id).catch((e) => setProblem(message(e)));
  if (!data) return <Loading error={error} reload={reload} />;
  const { me, users } = data;
  const last = me?.admin ? LAST.admin : LAST.member;
  const joining = path === "/onboarding";
  return (
    <div className="mx-auto flex min-h-dvh max-w-[30rem] flex-col bg-cream shadow-xl">
      {/* 서비스 이름 줄은 홈과 안쪽 화면에만 둔다. 다른 탭은 화면 제목이 바로 나온다. */}
      {joining || (me && ["/lounge", "/friends", "/inbox", "/settings", "/demo", "/admin"].includes(path)) ? null : (
        <header className="flex items-center justify-between bg-cream pr-2 pl-5 text-umber">
          <div className="flex items-center gap-3">
            {me && path !== "/" ? <BackButton path={path} /> : null}
            <Link href="/" className="flex min-h-14 items-center text-[1.2rem] font-extrabold">사랑방</Link>
          </div>
          {me && path === "/" ? <WeatherBadge /> : null}
        </header>
      )}
      <main className="flex grow flex-col">
        {joining || me ? <Ctx value={{ me: me!, users, open: data.open, refresh: reload }}>{children}</Ctx> : (
          <div className="page">
            <h1>어떤 회원으로 볼까요?</h1>
            {users.length ? <p>시연용 가상 데이터예요.{data.open ? " 누구나 볼 수 있으니 실제 이름, 전화번호, 얼굴 사진은 넣지 마세요. 올린 내용은 얼마 뒤 사라져요." : ""}</p> : null}
            <Problem text={problem} />
            {users.length ? null : <p>로그인 기능을 준비하고 있어요. 지금은 로컬 데모에서만 볼 수 있습니다.</p>}
            {users.map((u) => <button key={u.id} className="btn line" onClick={() => enter(u.id)}>{u.nick}</button>)}
            {users.length ? <Confirm label="시연 자료 처음으로 되돌리기" ask="시연 중 만든 이야기와 녹음이 모두 지워져요. 되돌릴까요?" yes="되돌릴게요" onYes={async () => { await api("POST", "demo/reset", {}); location.assign("/"); }} leaves /> : null}
          </div>
        )}
      </main>
      {me && !joining ? (
        <nav aria-label="주요 메뉴" className="sticky bottom-0 z-10 grid grid-cols-4 overflow-hidden rounded-t-3xl border-t-2 border-line bg-white pb-[env(safe-area-inset-bottom)]">
          {[...NAV, last].map((n) => {
            const on = n.href === "/" ? ["/", "/buddy", "/meet", "/lounge", "/memory", "/festival", "/welfare", "/scam"].includes(path) || path.startsWith("/posts/") || path.startsWith("/buddy/") : path.startsWith(n.href) || (n === last && ["/care", "/meds", "/demo"].includes(path));
            const count = n.href === "/inbox" ? data.unread.news : n.href === "/friends" ? data.unread.requests : 0;
            return (
              <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined} className={`relative flex min-h-16 flex-col items-center justify-center py-1 text-center text-[max(19px,min(.95rem,6vw))] leading-tight font-bold ${on ? "bg-butter text-bark" : "text-soft"}`}>
                <svg width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={n.d} /></svg>
                {n.label}
                {count ? <span className="absolute top-1 right-1 min-w-6 rounded-full bg-coral px-1.5 text-center text-[.95rem] leading-snug text-white">{count}<span className="sr-only">{n.href === "/friends" ? "개의 친구 요청" : "개의 새 소식"}</span></span> : null}
              </Link>
            );
          })}
        </nav>
      ) : null}
    </div>
  );
}
