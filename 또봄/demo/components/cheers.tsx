"use client";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode } from "react";
import { useMe } from "./shell";
import { api, Problem, useAction, type PostView } from "./ui";

const tool = "btn flex-auto gap-1.5! border-2 px-1! whitespace-nowrap";
export const TOOL = `${tool} border-wheat bg-white text-umber`;
// 글을 연 화면의 세로형 버튼: 그림을 위에, 글자를 아래에 두고 한 줄에 모은다. 버튼이 아닌 것(인사말 칸, 안내)은 한 줄을 다 쓴다.
export const TILES = "grid grid-cols-[repeat(auto-fit,minmax(min(4.4rem,100%),1fr))] gap-2.5 [&>:not(.btn)]:col-span-full [&>.btn]:min-h-24! [&>.btn]:flex-col [&>.btn]:gap-1.5! [&>.btn]:px-1! [&>.btn]:leading-tight [&>.btn>svg]:size-9";

// 글 아래에 나란히 두는 버튼: 좋아요, (목록에서는) 댓글. 좋아요는 다시 누르면 거두고, 내 글에는 받은 수만 보여준다.
export function Cheers({ post: p, onDone, tall = false, children }: { post: PostView; onDone: () => Promise<unknown>; tall?: boolean; children?: ReactNode }) {
  const { me } = useMe();
  const router = useRouter();
  const path = usePathname();
  const { busy, error, act } = useAction();
  const on = p.cheer === "like";
  const label = <>
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[1.4rem] shrink-0" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20.4 4.3 12.7a4.5 4.5 0 0 1 6.4-6.4L12 7.6l1.3-1.3a4.5 4.5 0 0 1 6.4 6.4z" /></svg>
    좋아요{p.cheers.like ? ` ${p.cheers.like}` : ""}
  </>;
  const press = () => {
    if (!me.verified) return router.push(`/verify?back=${encodeURIComponent(path)}`);
    act(async () => { await api("POST", `posts/${p.id}/cheer`, { kind: on ? null : "like" }); await onDone(); });
  };
  return (
    <>
      <div className={tall ? TILES : "flex flex-wrap gap-3"}>
        {me.admin || !p.author.id || p.author.id === me.id ? <p className="flex flex-auto items-center justify-center gap-1 px-1 font-bold whitespace-nowrap text-umber">{label}</p> : <button type="button" aria-pressed={on} disabled={busy} onClick={press} className={on ? `${tool} border-coral bg-butter text-coral` : TOOL}>{label}</button>}
        {children}
      </div>
      <Problem text={error} />
    </>
  );
}
