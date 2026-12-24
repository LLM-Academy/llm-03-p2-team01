"use client";
import Link from "next/link";
import { House, letterWhen, Loading, useApi, wakeVoice, type Person } from "@/components/ui";

type Mailbox = { boxes: { id: number; user: Person; last: string; at: number | null; unread: number }[] };
// 메신저의 대화 목록처럼 한 줄에 한 사람씩: 그림, 별명, 마지막 편지, 시각.
export default function MailboxPage() {
  const { data, error, reload } = useApi<Mailbox>("mailbox", 5000);
  if (!data) return <Loading error={error} reload={reload} />;
  return (
    <div className="page">
      <h1>편지함</h1>
      {data.boxes.length ? (
        <ul className="-mx-5 border-y border-line bg-white">
          {data.boxes.map((c) => (
            <li key={c.id} className="border-b border-line last:border-0">
              <Link href={`/letters/${c.id}`} onClick={wakeVoice} className="flex items-start gap-4 px-5 py-4">
                <House who={c.user} size={64} />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <b className="text-[1.1rem]">{c.user.nick} 님</b>
                    {c.at ? <span className="text-[.95rem] text-soft">{letterWhen(c.at)}</span> : null}
                  </span>
                  <span className="flex items-start justify-between gap-3">
                    <span className={`line-clamp-2 ${c.unread ? "font-bold" : "text-soft"}`}>{c.last}</span>
                    {c.unread ? <span className="min-w-7 shrink-0 rounded-full bg-coral px-2 text-center text-[.95rem] font-bold text-white">{c.unread}<span className="sr-only">통의 새 편지</span></span> : null}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="card"><p>아직 편지를 주고받을 친구가 없어요. 서로 친구가 되면 여기서 편지를 써요.</p><Link className="btn main" href="/friends">친구 찾으러 가기</Link></div>
      )}
    </div>
  );
}
