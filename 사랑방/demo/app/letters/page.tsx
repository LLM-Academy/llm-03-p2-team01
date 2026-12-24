"use client";
import Link from "next/link";
import { Envelope, Loading, Name, useApi, type Person } from "@/components/ui";

type Mailbox = { boxes: { id: number; user: Person; last: string; unread: number }[] };
export default function MailboxPage() {
  const { data, error, reload } = useApi<Mailbox>("mailbox", 5000);
  if (!data) return <Loading error={error} reload={reload} />;
  return (
    <div className="page">
      <h1>편지함</h1>
      {data.boxes.length ? (
        <section className="-mt-3">
          {data.boxes.map((c) => (
            <article key={c.id} className="item">
              {c.unread ? <span className="self-start rounded-full bg-coral px-3 py-0.5 text-[.95rem] font-bold text-white">새 편지 {c.unread}통</span> : null}
              <Name who={c.user} />
              {c.unread ? null : <p className="line-clamp-2">{c.last}</p>}
              <Link className={`btn ${c.unread ? "main" : "line"}`} href={`/letters/${c.id}`}><Envelope />편지함 열기</Link>
            </article>
          ))}
        </section>
      ) : (
        <div className="card"><p>아직 편지를 주고받을 친구가 없어요. 서로 친구가 되면 여기서 편지를 써요.</p><Link className="btn main" href="/friends">친구 찾으러 가기</Link></div>
      )}
    </div>
  );
}
