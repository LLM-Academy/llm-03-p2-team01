"use client";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { BuddyNote, HelpCard } from "@/components/buddy-note";
import Composer from "@/components/composer";
import { Befriend } from "@/components/greet";
import { useMe } from "@/components/shell";
import { BUDDY, ROOMS } from "@/lib/options";
import { api, Confirm, Loading, Name, PostPhoto, Safety, Said, useApi, type Person, type PostView, type Voice } from "@/components/ui";

type Reply = { id: number; author: Person; to: Person; text: string | null; voice: Voice; at: number };
export default function Post() {
  const { id } = useParams<{ id: string }>();
  const { me } = useMe();
  const router = useRouter();
  const { data, error, reload } = useApi<PostView & { question?: string; list: Reply[] }>(`posts/${id}`, 5000);
  const [to, setTo] = useState<Reply>();
  if (!data || error) return <Loading error={error} reload={reload} />;
  const mine = data.author.id === me.id;
  const home = data.room ? "/memory" : "/lounge";
  const target = to?.author ?? (mine ? undefined : data.author);
  return (
    <div className="page">
      {data.question ? <p className="font-bold text-bark">{data.question}</p> : data.room ? <p className="font-bold text-bark">자유소통방{data.room === "free" ? "" : ` · ${ROOMS[data.room]}`}</p> : null}
      <article className="flex flex-col gap-4">
        <Name who={data.author} at={data.at} />
        <PostPhoto post={data} />
        <Said text={data.text} voice={data.voice} read={!!data.room} />
        <Befriend who={data.author} tie={data.tie} onDone={reload} />
        {mine ? <Confirm label="이 이야기 지우기" ask="지우면 되돌릴 수 없어요. 지울까요?" yes="지울게요" onYes={async () => { await api("DELETE", `posts/${id}`); router.push(home); }} leaves /> : <Safety who={data.author} kind="post" target={data.id} onBlocked={() => router.push(home)} />}
      </article>
      {data.help ? <HelpCard help={data.help} /> : null}
      <section className="border-t-2 border-bark pt-5">
        <h2>{data.list.length ? `답장 ${data.list.length}개` : "답장"}</h2>
        {data.buddy ? <BuddyNote note={data.buddy} /> : null}
        {data.list.map((r) => (
          <article key={r.id} className="item">
            <Name who={r.author} at={r.at} />
            {r.to.id !== data.author.id ? <p className="font-semibold text-soft">{r.to.nick} 님께</p> : null}
            <Said text={r.text} voice={r.voice} read={!!data.room} />
            <div className="flex flex-wrap items-center gap-2">
              {r.author.id === me.id ? <Confirm label="지우기" ask="이 답장을 지울까요?" yes="지울게요" onYes={async () => { await api("DELETE", `replies/${r.id}`); await reload(); }} /> : (
                <>
                  <button className="btn line" aria-pressed={to?.id === r.id} onClick={() => setTo(r)}>{r.author.nick}{r.author.admin ? "에게" : " 님께"} 답하기</button>
                  <Safety who={r.author} kind="reply" target={r.id} onBlocked={reload} />
                </>
              )}
            </div>
          </article>
        ))}
        {data.list.length || (mine && data.buddy) ? null : <p className="pt-3 text-soft">{data.waiting ? `30분쯤 뒤에 AI ${BUDDY.name}가 댓글을 남겨요. 이웃의 답장도 기다리고 있어요.` : mine ? "이웃의 답장을 기다리고 있어요." : "첫 답장을 남겨 보세요."}</p>}
      </section>
      {target ? (
        <section className="flex flex-col gap-3">
          <h2>{target.nick}{target.admin ? "에게" : " 님께"} 답하기</h2>
          <Composer dictate record={!!data.question || !!data.room} key={target.id} audience="사랑방 회원들이 보고 들을 수 있어요." action="답장 올리기" onSend={async (p) => { await api("POST", `posts/${id}/replies`, { ...p, toReply: to?.id }); setTo(undefined); await reload(); }} />
        </section>
      ) : null}
    </div>
  );
}
