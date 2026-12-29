"use client";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Composer from "@/components/composer";
import { Cheers, TILES } from "@/components/cheers";
import { Befriend } from "@/components/greet";
import { useBack, useMe } from "@/components/shell";
import { PersonLink } from "@/components/story";
import { ROOMS } from "@/lib/options";
import { api, Confirm, Loading, Name, PostPhoto, Safety, Said, useApi, type Person, type PostView, type Voice } from "@/components/ui";

type Reply = { id: number; author: Person; to: Person; text: string | null; voice: Voice; at: number };
export default function Post() {
  const { id } = useParams<{ id: string }>();
  const { me } = useMe();
  const router = useRouter();
  const { data, error, reload } = useApi<PostView & { question?: string; list: Reply[] }>(`posts/${id}`, 5000);
  const [to, setTo] = useState<Reply>();
  const [writing, setWriting] = useState(useSearchParams().has("write")); // 목록에서 댓글을 다 읽고 바로 쓰러 온 때
  const [done, setDone] = useState(false);
  const replies = useRef<HTMLElement>(null);
  const close = (sent = false) => {
    setWriting(false);
    setTo(undefined);
    setDone(sent);
    if (!sent) requestAnimationFrame(() => scrollTo(0, 0));
  };
  // 올린 뒤에는 목록이 다시 그려진 다음, 방금 올린 댓글과 올렸다는 말이 보이게 한다.
  useEffect(() => { if (done && !writing) replies.current?.lastElementChild?.scrollIntoView({ block: "center" }); }, [done, writing]);
  useBack(writing, close);
  const write = (r?: Reply) => { setTo(r); setDone(false); setWriting(true); scrollTo(0, 0); };
  if (!data || error) return <Loading error={error} reload={reload} />;
  const mine = data.author.id === me.id;
  const home = "/memory";
  const target = to?.author ?? (mine ? undefined : data.author);
  // 친구 요청을 누르면 인사말 칸이 버튼 아래에 열린다.
  const actions = <>
    {mine ? null : <button className="btn main" onClick={() => write()}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4c5 0 9 3.600 9 8s-4 8-9 8c-1.500 0-3-.3-4.300-.9L3 20l1.400-3.700A7.300 7.300 0 0 1 3 12c0-4.400 4-8 9-8Z" /><path d="M8 12h.01M12 12h.01M16 12h.01" /></svg>댓글 쓰기</button>}
    <Befriend who={data.author} tie={data.tie} onDone={reload} />
  </>;
  // 쓰는 동안에는 받은 글과 쓰는 칸만 맨 위에 보여준다. 그만두려면 위의 '뒤로'를 누른다.
  if (writing && target) return (
    <div className="page grow gap-3! pt-1! pb-0!">
      <h1 className="text-[1.2rem]!">{target.nick}{target.admin ? "에게" : " 님께"} 답하기</h1>
      {(to ?? data).text ? <blockquote className="rounded-2xl bg-butter px-4 py-1.5 leading-snug"><b className="block text-[.95rem] text-umber">{target.nick}{target.admin ? "" : " 님"}의 {to ? "댓글" : "이야기"}</b><span className="line-clamp-2 [@media(max-height:780px)]:line-clamp-1">{(to ?? data).text}</span></blockquote> : null}
      <Composer dictate side pin record={false} audience="또봄 회원들이 볼 수 있어요." action="댓글 올리기" onSend={async (p) => { await api("POST", `posts/${id}/replies`, { ...p, toReply: to?.id }); await reload(); close(true); }} />
    </div>
  );
  return (
    <div className="page grow gap-4! pt-1!">
      {data.question ? <p className="font-bold text-bark">{data.question}</p> : data.room ? <p className="font-bold text-bark">이야기방 · {ROOMS[data.room]}</p> : null}
      <article className="card gap-4! border border-line p-4!">
        {data.room ? <PersonLink who={data.author} at={data.at} me={me.id} /> : <Name who={data.author} at={data.at} />}
        <PostPhoto post={data} />
        <div className="flex flex-col gap-3 text-[1.25rem] leading-normal"><Said text={data.text} voice={data.voice} read={false} /></div>
        {data.room ? <Cheers tall post={data} onDone={reload}>{actions}</Cheers> : <div className={TILES}>{actions}</div>}
        {mine ? <Confirm label="이 이야기 지우기" ask="지우면 되돌릴 수 없어요. 지울까요?" yes="지울게요" onYes={async () => { await api("DELETE", `posts/${id}`); router.push(home); }} leaves /> : <Safety who={data.author} kind="post" target={data.id} onBlocked={() => router.push(home)} />}
      </article>
      <section ref={replies} className="border-t-2 border-bark pt-5">
        <h2>{data.list.length ? `댓글 ${data.list.length}개` : "댓글"}</h2>
        {data.list.map((r) => (
          <article key={r.id} className={`item ${r.author.id === me.id ? "border-2 border-wheat" : ""}`}>
            {r.author.id === me.id ? <p className="font-bold text-umber">내 댓글</p> : null}
            <Name who={r.author} at={r.at} />
            {r.to.id !== data.author.id ? <p className="font-semibold text-soft">{r.to.nick} 님께</p> : null}
            <div className="flex flex-col gap-3 text-[1.15rem] leading-normal"><Said text={r.text} voice={r.voice} read={false} /></div>
            <div className="flex flex-wrap items-center gap-2">
              {r.author.id === me.id ? <Confirm label="지우기" ask="이 댓글을 지울까요?" yes="지울게요" onYes={async () => { await api("DELETE", `replies/${r.id}`); await reload(); }} /> : (
                <>
                  <button className="btn line" onClick={() => write(r)}>{r.author.nick}{r.author.admin ? "에게" : " 님께"} 답하기</button>
                  <Safety who={r.author} kind="reply" target={r.id} onBlocked={reload} />
                </>
              )}
            </div>
          </article>
        ))}
        {data.list.length ? null : <p className="pt-3 text-soft">{mine ? "이웃의 댓글을 기다리고 있어요." : "첫 댓글을 남겨 보세요."}</p>}
        {done ? <p role="status" className="mt-3 rounded-2xl border-2 border-wheat bg-butter px-4 py-2 font-bold">댓글을 올렸어요.</p> : null}
      </section>
    </div>
  );
}
