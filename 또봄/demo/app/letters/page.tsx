"use client";
import Link from "next/link";
import { House, letterWhen, Loading, useApi, wakeVoice, type Person } from "@/components/ui";

type Mailbox = { boxes: { id: number; user: Person; last: string; at: number | null; unread: number; reply: boolean }[] };
// 메신저의 대화 목록처럼 한 줄에 한 사람씩: 그림, 별명, 마지막 편지, 시각.
export default function MailboxPage() {
  const { data, error, reload } = useApi<Mailbox>("mailbox", 5000);
  if (!data) return <Loading error={error} reload={reload} />;
  return (
    <div className="page">
      <h1 className="text-[2.25rem]!">편지함</h1>
      {data.boxes.length ? (
        <ul className="-mx-5 border-y border-line bg-white">
          {data.boxes.map((c) => (
            <li key={c.id} className="border-b border-line last:border-0">
              {/* 좁은 휴대폰에서는 답장하기가 한 줄에 들어가도록 편지 내용을 그림 아래에 놓는다. */}
              <Link href={`/letters/${c.id}`} onClick={wakeVoice} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-5 gap-y-3 px-5 py-5 min-[480px]:grid-rows-[auto_1fr] min-[480px]:items-start min-[480px]:gap-x-7 min-[480px]:gap-y-1 min-[480px]:py-6">
                <span className="min-[480px]:row-span-2"><House who={c.user} size={96} /></span>
                <span className="flex min-w-0 flex-col leading-snug min-[480px]:flex-row min-[480px]:flex-wrap min-[480px]:items-baseline min-[480px]:justify-between min-[480px]:gap-x-3">
                  <b className="text-[1.65rem]">{c.user.nick} 님</b>
                  {c.at ? <span className="text-[1.425rem] text-soft">{letterWhen(c.at)}</span> : null}
                </span>
                <span className="col-span-2 flex items-start justify-between gap-3 text-[1.5rem] leading-snug min-[480px]:col-span-1">
                  <span className={c.reply ? "grow rounded-2xl bg-sun px-4 py-2 text-center font-extrabold text-ink min-[480px]:grow-0" : `line-clamp-2 ${c.unread ? "font-bold" : "text-soft"}`}>{c.reply ? `${c.user.nick}님께 답장하기` : c.last}</span>
                  {c.unread ? <span className="min-w-10 shrink-0 rounded-full bg-coral px-3 text-center text-[1.425rem] font-bold text-white">{c.unread}<span className="sr-only">통의 새 편지</span></span> : null}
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
