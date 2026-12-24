"use client";
import Link from "next/link";
import { useState } from "react";
import Composer from "@/components/composer";
import { Befriend } from "@/components/greet";
import { useMe } from "@/components/shell";
import { BUDDY } from "@/lib/options";
import { api, Loading, Name, Said, useApi, type PostView } from "@/components/ui";

type Prompt = { id: number; topic: string; text: string; today: number };

// 이웃의 답장이 없을 때 무안하지 않도록 "0개"라고 쓰지 않는다.
const count = (p: PostView) => (!p.replies && p.buddy ? `${BUDDY.name} 댓글 1개` : p.replies ? `답장 ${p.replies}개` : "");

// 말하기를 누르면 열린 칸이 하단 메뉴에 가리지 않게 가운데로 옮긴다.
const center = (e: HTMLElement | null) => e?.scrollIntoView({ block: "center" });

// 위에는 사랑방이 내는 오늘의 고민, 아래에는 회원이 직접 올린 고민. 쓰는 칸은 누를 때만 열린다.
export default function Lounge() {
  const { me } = useMe();
  const talk = useApi<{ prompts: Prompt[]; posts: (PostView & { prompt: string })[] }>("today", 5000);
  const { data, error, reload } = useApi<{ posts: PostView[] }>("posts", 5000);
  const [pick, setPick] = useState(0);
  const [answering, setAnswering] = useState(false);
  const [telling, setTelling] = useState(false);
  const [open, setOpen] = useState(false);
  if (!data || !talk.data) return <Loading error={error || talk.error} reload={() => Promise.all([reload(), talk.reload()])} />;
  const { prompts, posts } = talk.data;
  const prompt = prompts.find((p) => p.id === pick) ?? prompts[0];
  const answers = posts.filter((p) => p.prompt === prompt.topic);
  return (
    <div className="page">
      <h1>고민방</h1>
      <section aria-label="오늘의 고민" className="card">
        <p className="font-bold text-bark">{prompt.today ? "오늘의 고민" : "지난 고민"} · {prompt.topic}</p>
        <h2 className="text-balance">{prompt.text}</h2>
        {me.admin || answering ? null : <button className="btn main" onClick={() => setAnswering(true)}>내 생각 말하기</button>}
        <button className="btn plain self-start" aria-expanded={open} aria-controls="answers" onClick={() => setOpen(!open)}>{open ? "이웃들의 생각 접기" : `이웃들의 생각 ${answers.length}개 보기`}</button>
      </section>
      {answering && !me.admin ? (
        <div ref={center}><Composer auto dictate comment record={false} key={prompt.id} audience="사랑방 회원들이 보고 들을 수 있어요." action="내 생각 올리기" onSend={async (p) => { await api("POST", "posts", { ...p, promptId: prompt.id }); await talk.reload(); setAnswering(false); setOpen(true); }} /></div>
      ) : null}
      <section id="answers" hidden={!open}>
        <h2>이웃들의 생각</h2>
        {answers.map((p) => (
          <article key={p.id} className="item">
            <Name who={p.author} at={p.at} />
            <Said text={p.text} voice={p.voice} read={false} />
            <Link className="btn line" href={`/posts/${p.id}`}>{p.author.id === me.id ? "내 이야기 보기" : "답하기"}{count(p) ? ` · ${count(p)}` : ""}</Link>
          </article>
        ))}
        {answers.length ? null : <p className="pt-2 text-soft">아직 이야기가 없어요. 첫 이야기를 들려주세요.</p>}
        <h3 className="mt-6 mb-2 font-bold">다른 날의 고민</h3>
        <div className="flex flex-wrap gap-2" role="group" aria-label="고민 주제">
          {prompts.filter((p) => p.id !== prompt.id).map((p) => <button key={p.id} className="chip" onClick={() => { setPick(p.id); setAnswering(false); scrollTo(0, 0); }}>{p.topic}</button>)}
        </div>
      </section>
      <section className="flex flex-col">
        <h2>이웃들의 고민</h2>
        {me.admin ? null : telling ? (
          <div ref={center} className="mt-3 flex flex-col gap-3">
            <p>요즘 어떤 고민이 있으세요? 가족 이름이나 사는 곳은 빼고 말씀해 주세요.</p>
            <Composer auto dictate comment tidy="worry" record={false} audience="사랑방 회원들이 보고 들을 수 있어요." action="고민 올리기" onSend={async (p) => { await api("POST", "posts", p); await reload(); setTelling(false); }} />
          </div>
        ) : <button className="btn line mt-3 bg-butter!" onClick={() => setTelling(true)}>내 고민 말하기</button>}
        {data.posts.map((p) => (
          <article key={p.id} className="item">
            <Name who={p.author} at={p.at} />
            <Said text={p.text} voice={p.voice} read={false} />
            <Link className="btn line" href={`/posts/${p.id}`}>{p.author.id === me.id ? "내 고민 보기" : "답하기"}{count(p) ? ` · ${count(p)}` : ""}</Link>
            <Befriend who={p.author} tie={p.tie} onDone={reload} />
          </article>
        ))}
        {data.posts.length ? null : <p className="pt-2 text-soft">아직 올라온 고민이 없어요. 첫 고민을 들려주세요.</p>}
      </section>
    </div>
  );
}
