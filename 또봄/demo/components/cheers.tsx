"use client";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode } from "react";
import { useMe } from "./shell";
import { api, Problem, useAction, type PostView } from "./ui";

const tool = "btn flex-auto gap-1.5! border-2 px-1! whitespace-nowrap";
export const TOOL = `${tool} border-wheat bg-white text-umber`;

// 글에 보내는 꽃. 보내기 전에는 꽃봉오리, 보내면 봄이처럼 웃는 노란 꽃이 핀다. 색을 구분하기 어려워도 모양으로 알 수 있다.
export const Flower = ({ open, className = "" }: { open: boolean; className?: string }) => (
  <svg aria-hidden="true" viewBox="0 0 28 28" className={`shrink-0 ${open ? "blossom" : ""} ${className}`} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    {open ? (
      <g stroke="var(--color-wheat)" strokeWidth="1.2">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((d) => <ellipse key={d} cx="14" cy="5.6" rx="3.7" ry="4.6" fill="var(--color-sun)" transform={`rotate(${d} 14 14)`} />)}
        <circle cx="14" cy="14" r="6" fill="var(--color-butter)" />
        <path d="M11.9 13v.1M16.1 13v.1M11.7 15.7a2.9 2.9 0 0 0 4.600 0" stroke="var(--color-ink)" strokeWidth="1.7" />
      </g>
    ) : <path d="M14 15V25M14 22c-1-3-3.5-4-6-4 0 3 2.5 4.5 6 4ZM14 22c1-3 3.5-4 6-4 0 3-2.5 4.5-6 4ZM9 4.5c-1.5 6 .5 10.5 5 10.5s6.5-4.5 5-10.5L16.3 7 14 3l-2.3 4z" />}
  </svg>
);

// 글 아래에 나란히 두는 버튼: 꽃 한 송이, 댓글. 꽃은 기쁜 글에도 슬픈 글에도 보낼 수 있게 하나만 둔다. 다시 누르면 거둔다.
// 내 글에는 받은 꽃만 보여주고, 아직 없으면 비워 둔다. 저장할 때의 이름은 예전의 좋아요와 같은 like라 받은 수가 이어진다.
export function Cheers({ post: p, onDone, children }: { post: PostView; onDone: () => Promise<unknown>; children?: ReactNode }) {
  const { me } = useMe();
  const router = useRouter();
  const path = usePathname();
  const { busy, error, act } = useAction();
  const on = p.cheer === "like";
  const count = p.cheers.like ?? 0;
  const mine = me.admin || !p.author.id || p.author.id === me.id;
  const label = <><Flower open={mine ? !!count : on} className="size-[1.6rem]" />{mine ? `받은 꽃 ${count}송이` : count ? `꽃 ${count}송이` : "꽃 한 송이"}</>;
  const press = () => {
    if (!me.verified) return router.push(`/verify?back=${encodeURIComponent(path)}`);
    act(async () => { await api("POST", `posts/${p.id}/cheer`, { kind: on ? null : "like" }); await onDone(); });
  };
  return (
    <>
      <div className="flex flex-wrap gap-3">
        {mine ? count ? <p className="flex flex-auto items-center justify-center gap-1.5 px-1 font-bold whitespace-nowrap text-umber">{label}</p> : null : <button type="button" aria-pressed={on} disabled={busy} onClick={press} className={on ? `${tool} border-bark bg-butter text-ink` : TOOL}>{label}</button>}
        {children}
      </div>
      <Problem text={error} />
    </>
  );
}
