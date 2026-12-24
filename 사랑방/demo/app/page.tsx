"use client";
import Link from "next/link";
import Composer from "@/components/composer";
import Scene from "@/components/scene";
import { useMe } from "@/components/shell";
import { api, Listen, Loading, Name, Problem, Said, useAction, useApi, type PostView } from "@/components/ui";

type Home = {
  prompt: { id: number; topic: string; text: string }; posts: PostView[]; festival: { title: string };
  unread: { replies: number; messages: number; requests: number; total: number };
  care: { on: boolean; name: string; alert: { status: string } | null } | null;
};
export default function Today() {
  const { me } = useMe();
  const { data, error, reload } = useApi<Home>("home", 5000);
  const care = useAction();
  if (!data) return <Loading error={error} reload={reload} />;
  const { prompt, posts, unread } = data;
  const news = [unread.replies && `답장 ${unread.replies}개`, unread.requests && `친구 요청 ${unread.requests}개`, unread.messages && `대화 ${unread.messages}개`].filter(Boolean).join(", ");
  return (
    <>
      {data.care?.alert?.status === "asked" ? (
        <section role="alert" className="flex flex-col gap-3 bg-camellia p-5 text-white">
          <h2>{me.nick} 님, 오늘 괜찮으세요?</h2>
          <p>오늘 걸음이 거의 없어서 여쭤봐요. 밤 10시까지 답이 없으면 {data.care.name}에게 알려 드려요.</p>
          <button className="btn bg-white text-camellia" disabled={care.busy} onClick={() => care.act(async () => { await api("POST", "care/ok", {}); await reload(); })}>네, 괜찮아요</button>
          <Problem text={care.error} />
        </section>
      ) : null}
      <section className="bg-sea text-white">
        <div className="flex flex-col items-start gap-4 px-5 pt-6 pb-5">
          <p className="font-bold text-stamen">오늘의 고민 · {prompt.topic}</p>
          <h1 className="text-[1.75rem]!">{prompt.text}</h1>
          <Listen text={prompt.text} label="고민 듣기" className="bg-stamen text-deep" />
        </div>
        <Scene />
      </section>
      <div className="page">
        {unread.total ? <Link href="/inbox" className="btn flex-wrap justify-between! bg-stamen text-left! text-deep"><span>새 소식이 있어요<br /><span className="font-semibold">{news}</span></span><span className="shrink-0 underline underline-offset-4">보기</span></Link> : null}
        <section className="flex flex-col gap-4">
          <h2>{me.nick} 님은 어떠세요?</h2>
          <p>듣기만 하셔도 돼요. 가족 이름이나 사는 곳은 빼고 말씀해 주세요.</p>
          {me.admin ? <p className="text-soft">운영자는 이야기를 올릴 수 없어요. 답장은 남길 수 있습니다.</p> : <Composer audience="이 사랑방 회원들이 들을 수 있어요." action="사랑방에 올리기" onSend={async (p) => { await api("POST", "posts", { ...p, promptId: prompt.id }); await reload(); }} />}
        </section>
        <section>
          <h2>이웃의 생각</h2>
          {posts.length ? posts.map((p) => (
            <article key={p.id} className="item">
              <Name who={p.author} at={p.at} />
              <Said text={p.text} voice={p.voice} />
              <Link className="btn line" href={`/posts/${p.id}`}>{p.author.id === me.id ? `내 이야기 보기 · 답장 ${p.replies}개` : `답하기 · 답장 ${p.replies}개`}</Link>
            </article>
          )) : <p className="py-4 text-soft">아직 이야기가 없어요. 첫 이야기를 들려주세요.</p>}
        </section>
        <Link href="/festival" className="flex flex-col gap-1 rounded-3xl bg-deep p-5 text-white">
          <span className="font-bold text-stamen">이달의 노래잔치</span>
          <span className="text-[1.2rem] font-extrabold">{data.festival.title}</span>
          <span className="underline underline-offset-4">구경 가기</span>
        </Link>
        {data.care && !data.care.on ? <Link href="/care" className="btn line">자녀 안부 알림 켜기</Link> : null}
      </div>
    </>
  );
}
