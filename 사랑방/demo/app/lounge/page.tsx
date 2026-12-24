"use client";
import Link from "next/link";
import { useState } from "react";
import Composer from "@/components/composer";
import { useMe } from "@/components/shell";
import { api, Listen, Loading, Name, Said, useApi, type PostView } from "@/components/ui";

type Prompt = { id: number; topic: string; text: string; today: number };
export default function Lounge() {
  const { me } = useMe();
  const { data, error, reload } = useApi<{ prompts: Prompt[]; posts: (PostView & { prompt: string })[] }>("posts");
  const [pick, setPick] = useState(0);
  if (!data) return <Loading error={error} reload={reload} />;
  const prompt = data.prompts.find((p) => p.id === pick) ?? data.prompts[0];
  const posts = data.posts.filter((p) => p.prompt === prompt.topic);
  return (
    <div className="page">
      <h1>사랑방</h1>
      <div className="flex flex-wrap gap-2" role="group" aria-label="고민 주제">
        {data.prompts.map((p) => <button key={p.id} className="chip" aria-pressed={p.id === prompt.id} onClick={() => setPick(p.id)}>{p.topic}</button>)}
      </div>
      <section className="flex flex-col items-start gap-3">
        <h2>{prompt.text}</h2>
        <Listen text={prompt.text} label="고민 듣기" />
      </section>
      {me.admin ? null : <Composer key={prompt.id} audience="이 사랑방 회원들이 들을 수 있어요." action="사랑방에 올리기" onSend={async (p) => { await api("POST", "posts", { ...p, promptId: prompt.id }); await reload(); }} />}
      <section>
        {posts.length ? posts.map((p) => (
          <article key={p.id} className="item">
            <Name who={p.author} at={p.at} />
            <Said text={p.text} voice={p.voice} />
            <Link className="btn line" href={`/posts/${p.id}`}>{p.author.id === me.id ? "내 이야기 보기" : "답하기"} · 답장 {p.replies}개</Link>
          </article>
        )) : <p className="text-soft">아직 이야기가 없어요. 첫 이야기를 들려주세요.</p>}
      </section>
    </div>
  );
}
