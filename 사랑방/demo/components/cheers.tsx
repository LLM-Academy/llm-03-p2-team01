"use client";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useMe } from "./shell";
import { api, Problem, useAction, type PostView } from "./ui";

const tool = "btn flex-auto gap-1! border px-1! text-[.95rem] whitespace-nowrap";
export const TOOL = `${tool} border-line bg-cream text-umber`;

// 글 아래에 나란히 두는 버튼: 좋아요, (목록에서는 댓글), 공유. 좋아요는 다시 누르면 거두고, 내 글에는 받은 수만 보여준다.
export function Cheers({ post: p, onDone, children }: { post: PostView; onDone: () => Promise<unknown>; children?: ReactNode }) {
  const { me } = useMe();
  const router = useRouter();
  const path = usePathname();
  const { busy, error, act } = useAction();
  const [note, setNote] = useState("");
  const on = p.cheer === "like";
  const label = <>
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[1.1rem] shrink-0" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20.4 4.3 12.7a4.5 4.5 0 0 1 6.4-6.4L12 7.6l1.3-1.3a4.5 4.5 0 0 1 6.4 6.4z" /></svg>
    좋아요{p.cheers.like ? ` ${p.cheers.like}` : ""}
  </>;
  const press = () => {
    if (!me.verified) return router.push(`/verify?back=${encodeURIComponent(path)}`);
    act(async () => { await api("POST", `posts/${p.id}/cheer`, { kind: on ? null : "like" }); await onDone(); });
  };
  // 주소만 건넨다. 글은 로그인한 회원에게만 열린다.
  const share = async () => {
    const url = `${location.origin}/posts/${p.id}`;
    try {
      if (navigator.share) return await navigator.share({ url });
      await navigator.clipboard.writeText(url);
      setNote("주소를 복사했어요. 사랑방 회원만 열어 볼 수 있어요.");
    } catch (e) {
      if ((e as Error).name !== "AbortError") setNote("공유하지 못했어요. 다시 눌러 주세요.");
    }
  };
  return (
    <>
      <div className="-mx-2 flex flex-wrap gap-1">
        {me.admin || !p.author.id || p.author.id === me.id ? <p className="flex min-h-14 flex-auto items-center justify-center gap-1 px-1 text-[.95rem] font-bold whitespace-nowrap text-umber">{label}</p> : <button type="button" aria-pressed={on} disabled={busy} onClick={press} className={on ? `${tool} border-[#fdba74] bg-[#fff7ed] text-[#c2410c]` : TOOL}>{label}</button>}
        {children}
        <button type="button" className={TOOL} onClick={share}>
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[1.1rem] shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="6" cy="12" r="2.6" /><circle cx="18" cy="5.5" r="2.6" /><circle cx="18" cy="18.5" r="2.6" /><path d="m8.4 10.8 7.2-4M8.4 13.2l7.2 4" /></svg>
          공유
        </button>
      </div>
      {note ? <p role="status" className="font-bold text-umber">{note}</p> : null}
      <Problem text={error} />
    </>
  );
}
