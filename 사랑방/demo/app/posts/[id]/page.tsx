"use client";
import { useParams, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { BuddyNote, HelpCard } from "@/components/buddy-note";
import Composer from "@/components/composer";
import { Befriend } from "@/components/greet";
import { useBack, useMe } from "@/components/shell";
import { PersonLink } from "@/components/story";
import { BUDDY, ROOMS } from "@/lib/options";
import { api, Confirm, Loading, Name, PostPhoto, Safety, Said, useApi, type Person, type PostView, type Voice } from "@/components/ui";

type Reply = { id: number; author: Person; to: Person; text: string | null; voice: Voice; at: number };
export default function Post() {
  const { id } = useParams<{ id: string }>();
  const { me } = useMe();
  const router = useRouter();
  const { data, error, reload } = useApi<PostView & { question?: string; list: Reply[] }>(`posts/${id}`, 5000);
  const [to, setTo] = useState<Reply>();
  const [writing, setWriting] = useState(false);
  const replies = useRef<HTMLElement>(null);
  const close = (sent = false) => {
    setWriting(false);
    setTo(undefined);
    // 올린 뒤에는 방금 올린 답장이, 그만두면 글이 보이게 한다.
    requestAnimationFrame(() => { if (sent) replies.current?.lastElementChild?.scrollIntoView({ block: "center" }); else scrollTo(0, 0); });
  };
  useBack(writing, close);
  const write = (r?: Reply) => { setTo(r); setWriting(true); scrollTo(0, 0); };
  if (!data || error) return <Loading error={error} reload={reload} />;
  const mine = data.author.id === me.id;
  const home = data.room ? "/memory" : "/lounge";
  const target = to?.author ?? (mine ? undefined : data.author);
  // 쓰는 동안에는 받은 글과 쓰는 칸만 맨 위에 보여준다.
  if (writing && target) return (
    <div className="page gap-4!">
      <h1 className="text-[1.2rem]!">{target.nick}{target.admin ? "에게" : " 님께"} 답하기</h1>
      {(to ?? data).text ? <blockquote className="line-clamp-3 border-l-4 border-gold pl-3">{(to ?? data).text}</blockquote> : null}
      <Composer dictate side record={false} audience="사랑방 회원들이 보고 들을 수 있어요." action="답장 올리기" onSend={async (p) => { await api("POST", `posts/${id}/replies`, { ...p, toReply: to?.id }); await reload(); close(true); }} />
      <button className="btn plain" onClick={() => close()}>그만두기</button>
    </div>
  );
  return (
    <div className={`page grow ${mine ? "" : "pb-0!"}`}>
      {data.question ? <p className="font-bold text-bark">{data.question}</p> : data.room ? <p className="font-bold text-bark">취미 이야기방 · {ROOMS[data.room]}</p> : null}
      <article className="flex flex-col gap-4">
        {data.room ? <PersonLink who={data.author} at={data.at} me={me.id} /> : <Name who={data.author} at={data.at} />}
        <PostPhoto post={data} />
        <Said text={data.text} voice={data.voice} read={false} />
        <Befriend who={data.author} tie={data.tie} onDone={reload} />
        {mine ? <Confirm label="이 이야기 지우기" ask="지우면 되돌릴 수 없어요. 지울까요?" yes="지울게요" onYes={async () => { await api("DELETE", `posts/${id}`); router.push(home); }} leaves /> : <Safety who={data.author} kind="post" target={data.id} onBlocked={() => router.push(home)} />}
      </article>
      {data.help ? <HelpCard help={data.help} /> : null}
      <section ref={replies} className="border-t-2 border-bark pt-5">
        <h2>{data.list.length ? `답장 ${data.list.length}개` : "답장"}</h2>
        {data.buddy ? <BuddyNote note={data.buddy} /> : null}
        {data.list.map((r) => (
          <article key={r.id} className="item">
            <Name who={r.author} at={r.at} />
            {r.to.id !== data.author.id ? <p className="font-semibold text-soft">{r.to.nick} 님께</p> : null}
            <Said text={r.text} voice={r.voice} read={false} />
            <div className="flex flex-wrap items-center gap-2">
              {r.author.id === me.id ? <Confirm label="지우기" ask="이 답장을 지울까요?" yes="지울게요" onYes={async () => { await api("DELETE", `replies/${r.id}`); await reload(); }} /> : (
                <>
                  <button className="btn line" onClick={() => write(r)}>{r.author.nick}{r.author.admin ? "에게" : " 님께"} 답하기</button>
                  <Safety who={r.author} kind="reply" target={r.id} onBlocked={reload} />
                </>
              )}
            </div>
          </article>
        ))}
        {data.list.length || (mine && data.buddy) ? null : <p className="pt-3 text-soft">{data.waiting ? `30분쯤 뒤에 AI ${BUDDY.name}가 댓글을 남겨요. 이웃의 답장도 기다리고 있어요.` : mine ? "이웃의 답장을 기다리고 있어요." : "첫 답장을 남겨 보세요."}</p>}
      </section>
      {/* 글이 길어도 하단 메뉴 바로 위에 늘 떠 있다. 취미 이야기방의 '내 이야기 올리기'와 같은 자리다. */}
      {mine ? null : (
        <div className="sticky bottom-[calc(4rem+2px+env(safe-area-inset-bottom))] z-[5] -mx-5 mt-auto border-t-2 border-wheat bg-white px-5 py-2.5 shadow-[0_-6px_14px_rgb(84_80_69_/_.18)]">
          <button className="btn main w-full border-2 border-bark" onClick={() => write()}>답장 쓰기</button>
        </div>
      )}
    </div>
  );
}
