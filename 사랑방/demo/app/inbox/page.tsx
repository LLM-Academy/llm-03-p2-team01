"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMe } from "@/components/shell";
import { api, Listen, Loading, Name, Problem, Safety, useAction, useApi, type Person } from "@/components/ui";

type Inbox = {
  requests: { id: number; user: Person; greeting: string }[]; chats: { id: number; user: Person; last: string; unread: number }[];
  replies: { id: number; postId: number; author: Person; text: string | null; at: number; unread: boolean }[];
};
const New = () => <span className="self-start rounded-full bg-camellia px-3 py-0.5 text-[.8rem] font-bold text-white">새 소식</span>;
export default function InboxPage() {
  const { refresh } = useMe();
  const router = useRouter();
  const { data, error, reload } = useApi<Inbox>("inbox", 5000);
  const { busy, error: problem, act } = useAction();
  if (!data) return <Loading error={error} reload={reload} />;
  const answer = (id: number, action: string) => act(async () => { await api("PATCH", `connections/${id}`, { action }); refresh(); if (action === "accept") router.push(`/chats/${id}`); else await reload(); });
  const empty = !data.requests.length && !data.chats.length && !data.replies.length;
  return (
    <div className="page">
      <h1>내 소식</h1>
      <Problem text={problem} />
      {empty ? <p className="text-soft">아직 온 소식이 없어요. 이웃의 이야기에 먼저 답해 보시겠어요?</p> : null}
      {data.requests.map((r) => (
        <section key={r.id} className="flex flex-col gap-4 rounded-3xl bg-foam p-5">
          <h2>{r.user.nick} 님이 친구가 되고 싶어 해요</h2>
          <p>“{r.greeting}”</p>
          <Listen text={r.greeting} />
          <button className="btn main" disabled={busy} onClick={() => answer(r.id, "accept")}>친구 할래요</button>
          <button className="btn line" disabled={busy} onClick={() => answer(r.id, "reject")}>다음에요</button>
          <p className="text-soft">거절해도 상대에게 알리지 않아요.</p>
          <Safety who={r.user} onBlocked={reload} />
        </section>
      ))}
      {data.chats.length ? <section><h2>친구와 나눈 이야기</h2>{data.chats.map((c) => <div key={c.id} className="item">{c.unread ? <New /> : null}<Name who={c.user} /><p>{c.last}</p><Link className="btn line" href={`/chats/${c.id}`}>이야기하기</Link></div>)}</section> : null}
      {data.replies.length ? <section><h2>받은 답장</h2>{data.replies.map((r) => <div key={r.id} className="item">{r.unread ? <New /> : null}<Name who={r.author} at={r.at} /><p>{r.text ?? "목소리로 답했어요."}</p><Link className="btn line" href={`/posts/${r.postId}`}>답장 보러 가기</Link></div>)}</section> : null}
    </div>
  );
}
