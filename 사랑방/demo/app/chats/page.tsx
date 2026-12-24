"use client";
import Link from "next/link";
import { Loading, Name, useApi, type Person } from "@/components/ui";

type Chats = { chats: { id: number; user: Person; last: string; unread: number }[] };
export default function ChatsPage() {
  const { data, error, reload } = useApi<Chats>("chats", 5000);
  if (!data) return <Loading error={error} reload={reload} />;
  return (
    <div className="page">
      <h1>채팅방</h1>
      {data.chats.length ? (
        <section className="-mt-3">
          {data.chats.map((c) => (
            <article key={c.id} className="item">
              {c.unread ? <span className="self-start rounded-full bg-coral px-3 py-0.5 text-[.95rem] font-bold text-white">새 이야기 {c.unread}개</span> : null}
              <Name who={c.user} />
              <p className="line-clamp-2">{c.last}</p>
              <Link className={`btn ${c.unread ? "main" : "line"}`} href={`/chats/${c.id}`}>이야기하기</Link>
            </article>
          ))}
        </section>
      ) : (
        <div className="card"><p>아직 이야기할 친구가 없어요. 서로 친구가 되면 여기서 이야기해요.</p><Link className="btn main" href="/friends">친구 찾으러 가기</Link></div>
      )}
    </div>
  );
}
