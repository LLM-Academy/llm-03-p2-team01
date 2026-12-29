import Link from "next/link";
import { useState } from "react";
import { fold } from "@/lib/fold";
import { ROOMS } from "@/lib/options";
import { Cheers, TOOL } from "./cheers";
import { House, Listen, Loading, Name, PostPhoto, Said, useApi, type Person, type PostView, type Voice } from "./ui";

const day = new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric", timeZone: "Asia/Seoul" });

// 이름이 누르는 곳임을 알 수 있게 옆에 버튼 모양을 붙인다. 이 글이 아니라 그 이웃을 보는 곳이라 ‘글 보기’라고 쓰지 않는다.
const See = ({ mine }: { mine: boolean }) => <span className="inline-flex min-h-12 shrink-0 items-center rounded-2xl border-2 border-wheat bg-white px-3 font-bold text-umber">{mine ? "내 글 보기" : "이웃 보기"}</span>;

// 누르면 그 사람이 올린 글과 친구 요청이 있는 화면으로 간다. 떠난 이웃과 운영자는 그 화면이 없다.
export const PersonLink = ({ who, at, me }: { who: Person; at?: number; me: number }) => who.id && !who.admin ? (
  <Link href={`/people/${who.id}`} className="flex flex-wrap items-center justify-between gap-2" aria-label={who.id === me ? "내가 올린 글 모아 보기" : `${who.nick} 님이 올린 글과 친구 요청`}>
    <span className="min-w-[min(7rem,100%)] flex-1"><Name who={who} at={at} /></span>
    <See mine={who.id === me} />
  </Link>
) : <Name who={who} at={at} />;

// 글을 열지 않고 목록에서 펼쳐 보는 댓글. 댓글에 답하기, 지우기, 신고는 글을 연 화면에서 한다.
type Reply = { id: number; author: Person; to: Person; text: string | null; voice: Voice };
function Replies({ post: p, me }: { post: PostView; me: number }) {
  const { data, error, reload } = useApi<{ list: Reply[] }>(`posts/${p.id}`, 5000);
  if (!data) return <Loading error={error} reload={reload} />;
  return (
    <ul className="flex flex-col gap-2">
      {data.list.map((r) => (
        <li key={r.id} className={`rounded-2xl border-2 bg-cream px-4 py-2 leading-snug ${r.author.id === me ? "border-bark" : "border-cream"}`}>
          <b className="block">{r.author.id === me ? "내 댓글" : `${r.author.nick}${r.author.admin ? "" : " 님"}`}{r.to.id !== p.author.id ? <span className="font-normal text-soft"> · {r.to.id === me ? "나" : `${r.to.nick} 님`}에게</span> : null}</b>
          {r.text ? <p>{r.text}</p> : null}
          {r.voice ? <Listen voice={r.voice} label="목소리 듣기" /> : null}
        </li>
      ))}
    </ul>
  );
}

// 방금 올린 글은 몇 분 전인지, 하루가 지난 글은 날짜로 보여준다.
const ago = (at: number) => {
  const m = Math.max(0, Math.floor((Date.now() - at) / 60000));
  return m < 1 ? "방금 전" : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : day.format(at);
};

// 이야기방의 글 한 장. 위에서부터 누가 언제, 글, 사진, 누르는 버튼(좋아요, 댓글) 순서다. 댓글을 누르면 그 자리에서 모두 펼친다. named: 글쓴이의 이름을 함께 보여준다.
export function Story({ post: p, me, onDone, named = false }: { post: PostView; me: number; onDone: () => Promise<unknown>; named?: boolean }) {
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(false);
  const short = p.text ? fold(p.text) : null;
  const mine = p.author.id === me;
  // 종류는 누르는 것이 아니므로 버튼처럼 보이지 않게 때 옆에 글로 적는다.
  const when = <>{ago(p.at)}{p.room ? <> · <b className="text-umber">{ROOMS[p.room]}</b></> : null}</>;
  const who = <><House who={p.author} size={52} /><span className="min-w-0 flex-1"><span className="block text-[1.15rem] leading-snug font-extrabold">{p.author.nick}{p.author.admin ? "" : " 님"}</span><span className="block leading-snug text-soft">{when}</span></span></>;
  return (
    <article className="item border border-line p-4!">
      <div>
        {!named ? <p className="text-soft">{when}</p> : p.author.id && !p.author.admin ? (
          <Link href={`/people/${p.author.id}`} className="flex flex-wrap items-center justify-between gap-2" aria-label={mine ? "내가 올린 글 모아 보기" : `${p.author.nick} 님이 올린 글과 친구 요청`}><span className="flex min-w-[min(7rem,100%)] flex-1 items-center gap-2.5">{who}</span><See mine={mine} /></Link>
        ) : <div className="flex items-center gap-2.5">{who}</div>}
      </div>
      {p.prompt ? <p className="text-soft">이야깃거리 · {p.prompt}</p> : null}
      <div className="flex flex-col gap-2 text-[1.25rem] leading-normal text-ink">
        {/* 이야기를 누르면 글을 연 화면으로 간다 */}
        {p.text ? <Link href={`/posts/${p.id}`} className="block rounded-xl whitespace-pre-line active:bg-butter">{more ? p.text : (short ?? p.text)}</Link> : null}
        {short ? <button type="button" className="btn line self-start text-[1rem]" aria-expanded={more} onClick={() => setMore(!more)}>{more ? "접기" : "더보기"}</button> : null}
        <Said text={null} voice={p.voice} read={false} />
      </div>
      <PostPhoto post={p} />
      <div className="flex flex-col gap-2 border-t border-line pt-3">
        <Cheers post={p} onDone={onDone}>
          <button type="button" className={`${TOOL} aria-expanded:border-bark aria-expanded:bg-butter aria-expanded:text-bark`} aria-expanded={open} onClick={() => setOpen(!open)}>
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[1.4rem] shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4c5 0 9 3.6 9 8s-4 8-9 8c-1.5 0-3-.3-4.300-.9L3 20l1.400-3.700A7.300 7.300 0 0 1 3 12c0-4.400 4-8 9-8Z" /><path d="M8 12h.01M12 12h.01M16 12h.01" /></svg>
            댓글{p.replies ? ` ${p.replies}` : ""}{open ? " 접기" : ""}
          </button>
        </Cheers>
      </div>
      {open ? (
        <>
          {p.replies ? <Replies post={p} me={me} /> : <p>{mine ? "아직 댓글이 없어요." : "아직 댓글이 없어요. 첫 댓글을 남겨 보세요."}</p>}
          {/* 친구 요청, 신고·차단, 지우기, 댓글에 답하기는 글을 연 화면에 있다 */}
          <div className="flex flex-wrap gap-2">{mine ? null : <Link className="btn main flex-auto px-2!" href={`/posts/${p.id}?write=1`}>댓글 쓰기</Link>}<Link className="btn line flex-auto px-2!" href={`/posts/${p.id}`}>{mine ? "내 이야기 보기" : "이야기 열기"}</Link></div>
        </>
      ) : null}
    </article>
  );
}
