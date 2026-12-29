import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ROOMS } from "@/lib/options";
import { Cheers, TOOL } from "./cheers";
import { AddNeighbor } from "./greet";
import { api, Confirm, House, PostPhoto, Said, type Person, type PostView } from "./ui";

const day = new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric", timeZone: "Asia/Seoul" });

// 누르면 그 사람이 올린 글을 모아 보는 화면으로 간다. 떠난 이웃과 운영자는 그 화면이 없다. 내 글에만 옆에 버튼 모양을 붙이고, 이웃의 글에는 그 자리에 이웃 추가를 둔다.
const See = () => <span className="inline-flex min-h-12 shrink-0 items-center rounded-2xl border-2 border-wheat bg-white px-3 font-bold text-umber">내 글 보기</span>;
const about = (who: Person, me: number) => who.id === me ? "내가 올린 글 모아 보기" : `${who.nick} 님이 올린 글과 친구 요청`;

// 긴 이야기는 세 줄까지만 보이고, 더보기를 누르면 그 자리에서 나머지가 열린다. 줄 수는 화면 폭과 글자 크기에 따라 달라 그려진 높이로 잰다.
function Body({ text }: { text: string }) {
  const [more, setMore] = useState(false);
  const [long, setLong] = useState(false);
  const box = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el || more) return;
    const seen = new ResizeObserver(() => setLong(el.scrollHeight > el.clientHeight + 2));
    seen.observe(el);
    return () => seen.disconnect();
  }, [text, more]);
  return (
    <>
      <p ref={box} className={`whitespace-pre-line ${more ? "" : "line-clamp-3"}`}>{text}</p>
      {long ? <button type="button" className="btn line self-start text-[1rem]" aria-expanded={more} onClick={() => setMore(!more)}>{more ? "접기" : "더보기"}</button> : null}
    </>
  );
}

// 방금 올린 글은 몇 분 전인지, 하루가 지난 글은 날짜로 보여준다.
const ago = (at: number) => {
  const m = Math.max(0, Math.floor((Date.now() - at) / 60000));
  return m < 1 ? "방금 전" : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : day.format(at);
};

// 이야기방의 글 한 장. 위에서부터 누가 언제, 글, 사진, 누르는 버튼(좋아요, 댓글) 순서다. 댓글을 누르면 바로 쓰는 화면으로 간다. 글만 따로 여는 화면은 없다. named: 글쓴이의 이름을 함께 보여준다.
export function Story({ post: p, me, onDone, named = false }: { post: PostView; me: number; onDone: () => Promise<unknown>; named?: boolean }) {
  const mine = p.author.id === me;
  // 종류는 누르는 것이 아니므로 버튼처럼 보이지 않게 때 옆에 글로 적는다.
  const when = <>{ago(p.at)}{p.room ? <> · <b className="text-umber">{ROOMS[p.room]}</b></> : null}</>;
  const who = <><House who={p.author} size={52} /><span className="min-w-0 flex-1"><span className="block text-[1.15rem] leading-snug font-extrabold">{p.author.nick}{p.author.admin ? "" : " 님"}</span><span className="block leading-snug text-soft">{when}</span></span></>;
  return (
    <article className="item border border-line p-4!">
      {!named ? <p className="text-soft">{when}</p> : p.author.id && !p.author.admin ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link href={`/people/${p.author.id}`} className="flex min-w-[min(7rem,100%)] flex-1 flex-wrap items-center justify-between gap-2" aria-label={about(p.author, me)}><span className="flex min-w-[min(7rem,100%)] flex-1 items-center gap-2.5">{who}</span>{mine ? <See /> : null}</Link>
          {mine ? null : <AddNeighbor who={p.author} tie={p.tie} onDone={onDone} />}
        </div>
      ) : <div className="flex items-center gap-2.5">{who}</div>}
      {p.prompt ? <p className="text-soft">이야깃거리 · {p.prompt}</p> : null}
      <div className="flex flex-col gap-2 text-[1.25rem] leading-normal text-ink">
        {p.text ? <Body text={p.text} /> : null}
        <Said text={null} voice={p.voice} read={false} />
      </div>
      <PostPhoto post={p} />
      <div className="flex flex-col gap-2 border-t border-line pt-3">
        <Cheers post={p} onDone={onDone}>
          {/* 뒤로를 누르면 이 목록으로 돌아온다 */}
          <Link href={`/posts/${p.id}`} className={TOOL}>
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[1.4rem] shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4c5 0 9 3.6 9 8s-4 8-9 8c-1.5 0-3-.3-4.300-.9L3 20l1.400-3.700A7.300 7.300 0 0 1 3 12c0-4.400 4-8 9-8Z" /><path d="M8 12h.01M12 12h.01M16 12h.01" /></svg>
            댓글{p.replies ? ` ${p.replies}` : ""}
          </Link>
        </Cheers>
      </div>
      {mine ? <Confirm label="이 이야기 지우기" ask="지우면 되돌릴 수 없어요. 지울까요?" yes="지울게요" onYes={async () => { await api("DELETE", `posts/${p.id}`); await onDone(); }} /> : null}
    </article>
  );
}
