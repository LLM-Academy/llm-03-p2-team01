"use client";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode } from "react";
import { useMe } from "./shell";
import { api, Problem, useAction, type PostView } from "./ui";

const tool = "btn flex-auto gap-1! border px-1! text-[.95rem] whitespace-nowrap";
export const TOOL = `${tool} border-line bg-cream text-umber`;

// 글 아래에 나란히 두는 버튼: 좋아요, (목록에서는) 댓글. 좋아요는 다시 누르면 거두고, 내 글에는 받은 수만 보여준다.
export function Cheers({ post: p, onDone, children }: { post: PostView; onDone: () => Promise<unknown>; children?: ReactNode }) {
  const { me } = useMe();
  const router = useRouter();
  const path = usePathname();
  const { busy, error, act } = useAction();
  const on = p.cheer === "like";
  const label = <>
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[1.1rem] shrink-0" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20.4 4.3 12.7a4.5 4.5 0 0 1 6.4-6.4L12 7.6l1.3-1.3a4.5 4.5 0 0 1 6.4 6.4z" /></svg>
    좋아요{p.cheers.like ? ` ${p.cheers.like}` : ""}
  </>;
  const press = () => {
    if (!me.verified) return router.push(`/verify?back=${encodeURIComponent(path)}`);
    act(async () => { await api("POST", `posts/${p.id}/cheer`, { kind: on ? null : "like" }); await onDone(); });
  };
  return (
    <>
      <div className="-mx-2 flex flex-wrap gap-1">
        {me.admin || !p.author.id || p.author.id === me.id ? <p className="flex min-h-14 flex-auto items-center justify-center gap-1 px-1 text-[.95rem] font-bold whitespace-nowrap text-umber">{label}</p> : <button type="button" aria-pressed={on} disabled={busy} onClick={press} className={on ? `${tool} border-[#fdba74] bg-[#fff7ed] text-[#c2410c]` : TOOL}>{label}</button>}
        {children}
      </div>
      <Problem text={error} />
    </>
  );
}
