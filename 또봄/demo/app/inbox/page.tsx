"use client";
import Link from "next/link";
import { Flower } from "@/components/cheers";
import { Loading, Name, useApi, type Person } from "@/components/ui";
import { phoneSteps } from "@/lib/phone-steps";

type Inbox = {
  steps: { today: number | null; yesterday: number | null } | null;
  replies: { id: number; postId: number; author: Person; text: string | null; at: number; unread: boolean }[];
  flowers: { id: number; text: string | null; from: string[] }[];
};
const New = () => <span className="self-start rounded-full bg-coral px-3 py-0.5 text-[.95rem] font-bold text-white">새 소식</span>;
export default function InboxPage() {
  const { data, error, reload } = useApi<Inbox>("inbox", 5000);
  if (!data) return <Loading error={error} reload={reload} />;
  // Android 앱으로 열었으면 휴대전화가 센 걸음을, 아니면 시연용 가상 걸음을 보여준다. 실제 사용자 서버에는 가상 걸음이 없다.
  const phone = phoneSteps();
  const steps = phone ?? data.steps;
  const empty = !data.replies.length && !data.flowers.length;
  return (
    <>
    {steps ? (
      <section aria-label="오늘 걸음 수" className="head">
        <h1 className="mb-3">내 소식</h1>
        <p className="font-bold text-umber">오늘 걸으신 걸음</p>
        <p className="text-[2.2rem] leading-tight font-extrabold tabular-nums">{steps.today === null ? "아직 기록이 없어요" : `${steps.today.toLocaleString("ko-KR")}걸음`}</p>
        <p>{steps.yesterday === null ? "" : `어제 ${steps.yesterday.toLocaleString("ko-KR")}걸음 · `}나에게만 보여요</p>
        {phone ? (
          <>
            <p>{phone.first ? "오늘 앱을 처음 켠 뒤부터 센 걸음이에요. " : ""}{new Date(phone.at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric", hour: "numeric", minute: "numeric" })}에 확인했어요.</p>
            <a className="btn line mt-3" href="ttobom://steps">걸음 다시 보기</a>
          </>
        ) : <p className="text-[.95rem]">시연용 가상 걸음 수예요.</p>}
      </section>
    ) : null}
    <div className={`page ${steps ? "sheet" : ""}`}>
      {steps ? null : <h1>내 소식</h1>}
      {empty ? <p className="text-soft">아직 온 소식이 없어요. 이웃의 이야기에 먼저 답해 보시겠어요?</p> : null}
      {data.replies.length ? <section><h2>받은 답장</h2>{data.replies.map((r) => <div key={r.id} className="item">{r.unread ? <New /> : null}<Name who={r.author} at={r.at} /><p>{r.text ?? "목소리로 답했어요."}</p><Link className="btn line" href={`/posts/${r.postId}`}>답장 보러 가기</Link></div>)}</section> : null}
      {data.flowers.length ? (
        <section>
          <h2>받은 꽃</h2>
          {data.flowers.map((p) => (
            <div key={p.id} className="item flex-row! items-center">
              <Flower open className="size-[2.6rem]" />
              <div className="min-w-0">
                <p className="font-bold">{p.from[0]} 님{p.from.length > 1 ? ` 외 ${p.from.length - 1}분이 꽃 ${p.from.length}송이를` : "이 꽃 한 송이를"} 보냈어요.</p>
                <p className="line-clamp-1 text-soft">{p.text ?? "목소리로 올린 이야기"}</p>
              </div>
            </div>
          ))}
        </section>
      ) : null}
    </div>
    </>
  );
}
