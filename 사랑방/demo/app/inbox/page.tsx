"use client";
import Link from "next/link";
import { Loading, Name, useApi, type Person } from "@/components/ui";
import { BUDDY } from "@/lib/options";

type Inbox = {
  steps: { today: number | null; yesterday: number | null } | null;
  comments: { postId: number; text: string; at: number; unread: boolean }[];
  replies: { id: number; postId: number; author: Person; text: string | null; at: number; unread: boolean }[];
};
const New = () => <span className="self-start rounded-full bg-coral px-3 py-0.5 text-[.95rem] font-bold text-white">새 소식</span>;
export default function InboxPage() {
  const { data, error, reload } = useApi<Inbox>("inbox", 5000);
  if (!data) return <Loading error={error} reload={reload} />;
  const empty = !data.replies.length && !data.comments.length;
  return (
    <>
    {data.steps ? (
      <section aria-label="오늘 걸음 수" className="head">
        <p className="font-bold text-umber">오늘 걸으신 걸음</p>
        <p className="text-[2.2rem] leading-tight font-extrabold tabular-nums">{data.steps.today === null ? "아직 기록이 없어요" : `${data.steps.today.toLocaleString("ko-KR")}걸음`}</p>
        <p>{data.steps.yesterday === null ? "" : `어제 ${data.steps.yesterday.toLocaleString("ko-KR")}걸음 · `}나에게만 보여요</p>
        <p className="text-[.95rem]">시연용 가상 걸음 수예요.</p>
      </section>
    ) : null}
    <div className={`page ${data.steps ? "sheet" : ""}`}>
      <h1>내 소식</h1>
      {empty ? <p className="text-soft">아직 온 소식이 없어요. 이웃의 이야기에 먼저 답해 보시겠어요?</p> : null}
      {data.replies.length ? <section><h2>받은 답장</h2>{data.replies.map((r) => <div key={r.id} className="item">{r.unread ? <New /> : null}<Name who={r.author} at={r.at} /><p>{r.text ?? "목소리로 답했어요."}</p><Link className="btn line" href={`/posts/${r.postId}`}>답장 보러 가기</Link></div>)}</section> : null}
      {data.comments.length ? <section><h2>AI {BUDDY.name}가 남긴 댓글</h2>{data.comments.map((c) => <div key={c.postId} className="item">{c.unread ? <New /> : null}<p>{c.text}</p><Link className="btn line" href={`/posts/${c.postId}`}>내 글 보러 가기</Link></div>)}</section> : null}
    </div>
    </>
  );
}
