"use client";
import Link from "next/link";
import { useState } from "react";
import MemoryPicture from "@/components/memory-picture";
import Composer from "@/components/composer";
import { useMe } from "@/components/shell";
import { api, Listen, Loading, Name, Said, useApi, type PostView } from "@/components/ui";

type Story = { id: number; story: string };
type Prompt = { id: number; topic: string; text: string; today: number };
export default function MemoryTalk() {
  const { me } = useMe();
  const { data, error, reload } = useApi<{ prompts: Prompt[]; posts: (PostView & { prompt: string })[]; today: number; stories: Story[] }>("memory");
  const [pick, setPick] = useState(0);
  if (!data) return <Loading error={error} reload={reload} />;
  const prompt = data.prompts.find((p) => p.id === pick) ?? data.prompts.find((p) => p.id === data.today)!;
  const story = data.stories.find((s) => s.id === prompt.id)?.story ?? "";
  const posts = data.posts.filter((p) => p.prompt === prompt.topic);
  return (
    <div className="page">
      <p className="font-bold text-bark">그때 그 부산 · {prompt.topic}</p>
      <section className="flex flex-col items-start gap-3">
        <MemoryPicture id={prompt.id} className="w-full rounded-2xl" />
        <p className="text-[.95rem] text-soft">새로 그린 그림이에요. 실제 사진이 아니에요.</p>
        <p>{story}</p>
        <h1>{prompt.text}</h1>
        <Listen text={`${story} ${prompt.text}`} label="이야기 듣기" />
        <p>듣기만 하셔도 돼요. 가족 이름이나 사는 곳은 빼고 말씀해 주세요.</p>
      </section>
      {me.admin ? null : <Composer dictate key={prompt.id} audience="사랑방 회원들이 보고 들을 수 있어요." action="내 추억 올리기" onSend={async (p) => { await api("POST", "posts", { ...p, promptId: prompt.id }); await reload(); }} />}
      <section>
        {posts.length ? posts.map((p) => (
          <article key={p.id} className="item">
            <Name who={p.author} at={p.at} />
            <Said text={p.text} voice={p.voice} />
            <Link className="btn line" href={`/posts/${p.id}`}>{p.author.id === me.id ? "내 이야기 보기" : "답하기"} · 답장 {p.replies}개</Link>
          </article>
        )) : <p className="text-soft">아직 이야기가 없어요. 첫 이야기를 들려주세요.</p>}
      </section>
      <section className="flex flex-col gap-3">
        <h2>다른 추억</h2>
        <div className="flex flex-wrap gap-2" role="group" aria-label="추억 주제">
          {data.prompts.filter((p) => p.id !== prompt.id).map((p) => <button key={p.id} className="chip" onClick={() => { setPick(p.id); scrollTo(0, 0); }}>{p.topic}</button>)}
        </div>
      </section>
    </div>
  );
}
