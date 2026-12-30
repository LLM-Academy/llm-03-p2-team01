"use client";
import Link from "next/link";
import Portrait from "@/components/portrait";
import { Sealed, Spring, SPRING } from "@/components/sealed";
import WelfareFace from "@/components/welfare-face";
import { letterWhen, Loading, useApi, wakeVoice, type Person } from "@/components/ui";

type Mailbox = { welfare: { last: string | null; at: number | null; unread: number }; boxes: { id: number; user: Person; last: string; at: number | null; unread: number; reply: boolean }[] };
const ROW = "grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-2 px-4 py-4 min-[480px]:grid-rows-[auto_1fr] min-[480px]:items-start min-[480px]:gap-x-6 min-[480px]:gap-y-1 min-[480px]:py-5";
const HEAD = "flex min-w-0 flex-col leading-snug min-[480px]:flex-row min-[480px]:flex-wrap min-[480px]:items-baseline min-[480px]:justify-between min-[480px]:gap-x-3";
const FOOT = "col-span-2 flex items-start justify-between gap-3 text-[1.3rem] leading-snug min-[480px]:col-span-1";
const COUNT = "min-w-9 shrink-0 rounded-full bg-coral px-3 text-center text-[1.2rem] font-bold text-white";
// 메신저의 대화 목록처럼 한 줄에 한 사람씩: 그림, 별명, 마지막 편지, 시각. 맨 위 줄은 늘 복지 소식 알리미다.
// 친구의 그림을 누르면 그 친구가 올린 글로, 나머지를 누르면 편지로 간다.
export default function MailboxPage() {
  const { data, error, reload } = useApi<Mailbox>("mailbox", 5000);
  if (!data) return <Loading error={error} reload={reload} />;
  const { welfare } = data;
  return (
    <div className={`page grow pt-0! pb-32! ${SPRING}`}>
      <Spring />
      <h1 className="sr-only">편지함</h1>
      {/* 복지 소식은 화면 위에 붙이고, 친구는 한 사람씩 흰 카드로 띄워 사이로 봄 배경이 보이게 한다. */}
      <ul className="-mx-2 flex flex-col gap-3">
        <li className="-mx-3 rounded-b-3xl bg-butter px-3 shadow-[0_2px_10px_rgb(176_138_69/.12)]">
          <Link href="/letters/welfare" className={ROW}>
            <WelfareFace className="size-16 min-[480px]:row-span-2" />
            <span className={HEAD}>
              <b className="text-[1.4rem]">복지 소식 알리미</b>
              {welfare.at ? <span className="text-[1.2rem] text-soft">{letterWhen(welfare.at)}</span> : null}
            </span>
            <span className={FOOT}>
              <span className={`line-clamp-2 ${welfare.unread ? "font-bold" : "text-soft"}`}>{welfare.last ?? "아직 온 소식이 없어요."}</span>
              {welfare.unread ? <span className={COUNT}>{welfare.unread}<span className="sr-only">개의 새 소식</span></span> : null}
            </span>
          </Link>
        </li>
        {data.boxes.map((c) => (
          <li key={c.id} className="relative rounded-3xl border-2 border-[#f3e6bd] bg-white shadow-[0_2px_10px_rgb(176_138_69/.12)]">
            {/* 좁은 휴대폰에서는 답장하기가 한 줄에 들어가도록 편지 내용을 그림 아래에 놓는다. */}
            <Link href={`/letters/${c.id}?from=letters`} onClick={wakeVoice} className={ROW}>
              <span aria-hidden="true" className="size-16 self-start min-[480px]:row-span-2" />
              <span className={HEAD}>
                <b className="text-[1.4rem]">{c.user.nick} 님</b>
                {c.at ? <span className="text-[1.2rem] text-soft">{letterWhen(c.at)}</span> : null}
              </span>
              <span className={FOOT}>
                {/* 새 편지는 봉투 그림이 있는 칸으로 보여줘 지난 편지의 글과 구분한다. */}
                {c.unread ? (
                  <span className="flex grow items-center gap-1.5 rounded-2xl border-2 border-sun bg-[#fffdf8] px-2 py-2 shadow-[0_2px_10px_rgb(84_80_69/.08)]">
                    <Sealed width={52} />
                    <b className="min-w-0 grow text-[1.2rem] font-extrabold text-umber">{c.last}</b>
                    <span className={COUNT}>{c.unread}<span className="sr-only">통의 새 편지</span></span>
                  </span>
                ) : <span className={c.reply ? "grow rounded-2xl bg-sun px-4 py-2 text-center font-extrabold text-ink min-[480px]:grow-0" : "line-clamp-2 text-soft"}>{c.reply ? `${c.user.nick}님께 답장하기` : c.last}</span>}
              </span>
            </Link>
            {/* 링크 안에 링크를 넣을 수 없어 위에서 비워 둔 그림 자리에 겹쳐 놓는다. 누르는 곳은 그림보다 조금 넓다. */}
            <Link href={`/people/${c.user.id}`} aria-label={`${c.user.nick}님이 올린 글 보기`} className="absolute top-2 left-2 p-2 min-[480px]:top-3">
              <span className="relative block size-16 overflow-hidden rounded-[38%] after:absolute after:inset-0 after:rounded-[38%] after:border-2 after:border-bark [&_svg]:size-full"><Portrait who={c.user} photo={null} square /></span>
            </Link>
          </li>
        ))}
      </ul>
      {data.boxes.length ? null : (
        <div className="card"><p>아직 편지를 주고받을 친구가 없어요. 서로 친구가 되면 여기서 편지를 써요.</p><Link className="btn main" href="/friends">친구 찾으러 가기</Link></div>
      )}
    </div>
  );
}
