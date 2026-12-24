"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { api, Loading, message, useApi } from "./ui";

export type Me = { id: number; nick: string; admin: boolean; interests: string[]; relation: string | null; talkTime: string | null; gu: string | null; showGu: boolean; recommend: boolean };
type Session = { me: Me | null; unread: number; users: { id: number; nick: string }[] };
const Ctx = createContext<{ me: Me; refresh: () => void }>(null!);
export const useMe = () => useContext(Ctx);

const NAV = [
  { href: "/", label: "오늘", d: "M4 14 14 5l10 9v10H4zM11 24v-7h6v7" },
  { href: "/lounge", label: "사랑방", d: "M4 6h20v13H13l-6 5v-5H4z" },
  { href: "/friends", label: "친구", d: "M10 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM3 24c0-5 3-8 7-8s7 3 7 8M19 13a3.5 3.5 0 1 0-1-6.8M20 16c3 .5 5 3 5 8" },
  { href: "/inbox", label: "내 소식", d: "M4 7h20v15H4zM4 8l10 8 10-8" },
];

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { data, error, reload } = useApi<Session>("session", 5000);
  const [problem, setProblem] = useState("");
  useEffect(() => { reload(); }, [path, reload]);
  const enter = (id: number) => api("POST", "demo/enter", { id }).then(() => location.assign(id === 9 ? "/admin" : "/"), (e) => setProblem(message(e)));
  if (!data) return <Loading error={error} reload={reload} />;
  const { me, users } = data;
  const joining = path === "/onboarding";
  return (
    <div className="mx-auto flex min-h-dvh max-w-[30rem] flex-col bg-white shadow-xl">
      {users.length ? (
        <div className="flex flex-wrap items-center gap-2 bg-stamen px-4 py-2 text-[.8rem]">
          <span className="grow font-bold">시연용 · 가상 데이터</span>
          <label className="flex max-w-full flex-wrap items-center gap-2">
            회원 바꾸기
            <select id="demo-user" className="min-h-11 max-w-full rounded-lg border-2 border-deep bg-white px-2 font-bold" value={me?.id ?? ""} onChange={(e) => (e.target.value === "new" ? location.assign("/onboarding") : enter(Number(e.target.value)))}>
              {me ? null : <option value="">고르기</option>}
              {users.map((u) => <option key={u.id} value={u.id}>{u.nick}</option>)}
              <option value="new">새로 가입하기</option>
            </select>
          </label>
          {problem ? <p role="alert" className="w-full">{problem}</p> : null}
        </div>
      ) : null}
      <header className="flex items-center justify-between bg-sea pr-2 pl-5 text-white">
        <Link href="/" className="flex min-h-14 items-center text-[1.2rem] font-extrabold">온기마실</Link>
        {me && !joining ? <Link href={me.admin ? "/admin" : "/settings"} className="flex min-h-14 items-center px-3 font-bold underline underline-offset-4">{me.admin ? "운영 화면" : "설정"}</Link> : null}
      </header>
      <main className="flex grow flex-col">
        {joining || me ? <Ctx value={{ me: me!, refresh: reload }}>{children}</Ctx> : (
          <div className="page">
            <h1>어떤 회원으로 볼까요?</h1>
            {users.length ? null : <p>로그인 기능을 준비하고 있어요. 지금은 로컬 데모에서만 볼 수 있습니다.</p>}
            {users.map((u) => <button key={u.id} className="btn line" onClick={() => enter(u.id)}>{u.nick}</button>)}
            {users.length ? <Link className="btn main" href="/onboarding">새로 가입하기</Link> : null}
          </div>
        )}
      </main>
      {me && !joining ? (
        <nav aria-label="주요 메뉴" className="sticky bottom-0 z-10 grid grid-cols-4 border-t-2 border-line bg-white pb-[env(safe-area-inset-bottom)]">
          {NAV.map((n) => {
            const on = n.href === "/" ? path === "/" : path.startsWith(n.href);
            return (
              <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined} className={`relative flex min-h-16 flex-col items-center justify-center py-1 text-[.8rem] font-bold ${on ? "bg-foam text-sea" : "text-soft"}`}>
                <svg width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={n.d} /></svg>
                {n.label}
                {n.href === "/inbox" && data.unread ? <span className="absolute top-1 right-1 min-w-6 rounded-full bg-camellia px-1.5 text-center text-[.7rem] text-white">{data.unread}<span className="sr-only">개의 새 소식</span></span> : null}
              </Link>
            );
          })}
        </nav>
      ) : null}
    </div>
  );
}
