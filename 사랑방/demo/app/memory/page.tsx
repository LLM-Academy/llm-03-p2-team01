"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react";
import Composer from "@/components/composer";
import Gate from "@/components/gate";
import MemoryPicture from "@/components/memory-picture";
import { Camera } from "@/components/camera";
import { useBack, useDraft, useMe } from "@/components/shell";
import { Story } from "@/components/story";
import { api, Listen, Loading, Problem, useAction, useApi, type PostView } from "@/components/ui";
import { ROOMS } from "@/lib/options";
import type { Last } from "@/lib/room";
import { shrink } from "@/lib/shrink";

type Story = { id: number; story: string };
type Prompt = { id: number; topic: string; text: string };
type Room = "free" | "hobby" | "old";
type Data = { prompts: Prompt[]; posts: (PostView & { last: Last })[]; today: number; stories: Story[] };

// 사진은 골라도, 고르지 않아도 된다. 이야기는 한마디라도 있어야 이웃이 말을 걸 수 있다.
function Upload({ onDone, onClose }: { onDone: () => Promise<unknown>; onClose: () => void }) {
  const [pic, setPic] = useState<{ blob: Blob; url: string }>();
  const { busy, error, act } = useAction();
  const sent = useRef<number | null>(null);
  useDraft(!!pic);
  const [topic, setTopic] = useState<Room>("hobby");
  const url = pic?.url;
  const { me } = useMe();
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const choose = (f: File) => act(async () => { const blob = await shrink(f); sent.current = null; setPic({ blob, url: URL.createObjectURL(blob) }); });
  const upload = async () => {
    if (!pic) return null;
    if (sent.current) return sent.current;
    const res = await fetch("/api/photo?for=story", { method: "POST", body: pic.blob }).catch(() => null);
    const out = await res?.json().catch(() => null);
    if (!res?.ok) throw new Error(out?.error ?? "사진을 올리지 못했어요. 다시 눌러 주세요.");
    return (sent.current = out.id as number);
  };
  if (!me.verified) return <Gate />;
  return (
    <section aria-label="올리기" className="flex flex-col gap-4">
      <div role="group" aria-label="이야기 주제" className="flex flex-col gap-2">
        <h2>어떤 이야기인가요?</h2>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(7.4rem,100%),1fr))] gap-3">
          {(["hobby", "free"] as const).map((r) => <button key={r} className={`btn ${topic === r ? "border-2 border-bark bg-bark text-white" : "line"}`} aria-pressed={topic === r} onClick={() => setTopic(r)}>{ROOMS[r]}</button>)}
        </div>
      </div>
      {pic ? <img src={pic.url} alt="고른 사진" className="max-h-[28rem] w-full rounded-2xl bg-white object-contain" /> : null}
      <label className="btn line cursor-pointer has-focus-visible:outline-4 has-focus-visible:outline-coral"><Camera className="size-10 shrink-0" />{pic ? "다른 사진 고르기" : "사진 찍기·고르기"}
        <input id="snap" type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) choose(f); }} />
      </label>
      {/* 사진을 고른 뒤에만 조심할 점을 알린다 */}
      {pic ? <><button className="btn plain" onClick={() => { sent.current = null; setPic(undefined); }}>사진 빼기</button><p>다른 분이 나온 사진은 그분께 먼저 여쭤봐 주세요.</p></> : null}
      <Problem text={error} />
      <Composer dictate side record={false} disabled={busy} audience="사랑방 회원들이 보고 들을 수 있어요." action="이야기 올리기" onSend={async (p) => { await api("POST", "posts", { ...p, room: topic, photoId: await upload() }); await onDone(); }} />
      <button className="btn plain" onClick={onClose}>그만두기</button>
    </section>
  );
}

// 그때 그 부산: 무슨 말을 할지 막막할 때 꺼내 보는 이야깃거리
function OldBusan({ data, onDone }: { data: Data; onDone: () => Promise<unknown> }) {
  const { me } = useMe();
  const [pick, setPick] = useState(data.today);
  const [telling, setTelling] = useState(false);
  const prompt = data.prompts.find((p) => p.id === pick) ?? data.prompts[0];
  const story = data.stories.find((s) => s.id === prompt.id)?.story ?? "";
  return (
    <section aria-label="그때 그 부산" className="card">
      <p className="font-bold text-bark">그때 그 부산 · {prompt.topic}</p>
      <MemoryPicture id={prompt.id} className="w-full rounded-2xl" />
      <p className="text-[.95rem] text-soft">새로 그린 그림이에요. 실제 사진이 아니에요.</p>
      <p>{story}</p>
      <h2>{prompt.text}</h2>
      <Listen text={`${story} ${prompt.text}`} label="이야기 듣기" />
      {me.admin || telling ? null : <button className="btn main" onClick={() => setTelling(true)}>내 추억 말하기</button>}
      {telling ? <Composer dictate side record={false} key={prompt.id} audience="사랑방 회원들이 보고 들을 수 있어요." action="내 추억 올리기" onSend={async (p) => { await api("POST", "posts", { ...p, promptId: prompt.id }); await onDone(); setTelling(false); }} /> : null}
      <div className="flex flex-wrap gap-2" role="group" aria-label="다른 추억">
        {data.prompts.filter((p) => p.id !== prompt.id).map((p) => <button key={p.id} className="chip" onClick={() => { setPick(p.id); setTelling(false); }}>{p.topic}</button>)}
      </div>
    </section>
  );
}

// 서버가 최신순으로 보내므로 답장 수가 같으면 새 글이 먼저 온다.
const SORTS = {
  recent: { label: "최신순", by: () => 0 },
  old: { label: "오래된순", by: (a: PostView, b: PostView) => a.at - b.at },
  replies: { label: "답장순", by: (a: PostView, b: PostView) => b.replies - a.replies },
};
type Sort = keyof typeof SORTS;

// 취미 이야기방: 취미와 일상 이야기를 나누는 곳. 올릴 때 둘 중 하나를 고른다.
export default function FreeRoom() {
  const { me } = useMe();
  const { data, error, reload } = useApi<Data>("room", 5000);
  const [old, setOld] = useState(false);
  const [adding, setAdding] = useState(false);
  const [sort, setSort] = useState<Sort>("recent");
  useBack(adding, () => { setAdding(false); scrollTo(0, 0); });
  if (!data) return <Loading error={error} reload={reload} />;
  // 올리는 동안에는 올리기만 보여준다.
  if (adding) return <div className="page"><h1>내 이야기 올리기</h1><Upload onClose={() => setAdding(false)} onDone={async () => { await reload(); setAdding(false); scrollTo(0, 0); }} /></div>;
  const posts = [...data.posts].sort(SORTS[sort].by);
  return (
    <div className={`page grow pt-1! ${me.admin ? "" : "pb-0!"}`}>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-[1.2rem]!">취미 이야기방</h1>
        <div className="ml-auto flex flex-wrap justify-end gap-2" role="group" aria-label="정렬">
          {(Object.keys(SORTS) as Sort[]).map((k) => <button key={k} className="chip px-3! text-[.95rem]" aria-pressed={sort === k} onClick={() => setSort(k)}>{SORTS[k].label}</button>)}
        </div>
      </div>
      <section className="-mt-6">
        {posts.map((p) => <Story key={p.id} post={p} me={me.id} named />)}
        {posts.length ? null : <p className="pt-4 text-soft">아직 이야기가 없어요. 첫 이야기를 들려주세요.</p>}
      </section>
      <button className="btn line" aria-expanded={old} onClick={() => setOld(!old)}>{old ? "옛 부산 이야기 접기" : "옛 부산 이야기 보기"}</button>
      {old ? <OldBusan data={data} onDone={reload} /> : null}
      {/* 목록을 내려도 하단 메뉴(높이 6rem과 테두리 2px) 바로 위에 늘 떠 있다. 선과 그림자로 목록과 나눈다. */}
      {me.admin ? null : (
        <div className="sticky bottom-[calc(6rem+2px+env(safe-area-inset-bottom))] z-[5] -mx-5 mt-auto border-t-2 border-wheat bg-white px-5 py-2.5 shadow-[0_-6px_14px_rgb(84_80_69_/_.18)]">
          <button className="btn main min-h-[3rem]! w-full flex-wrap gap-x-2! gap-y-0! px-2! border-2 border-bark py-1! text-[1.1rem]!" onClick={() => { setAdding(true); scrollTo(0, 0); }}><Camera className="size-9 shrink-0" />내 이야기 올리기<span aria-hidden="true">😊</span></button>
        </div>
      )}
    </div>
  );
}
