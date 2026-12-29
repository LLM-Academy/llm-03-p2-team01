"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react";
import Composer from "@/components/composer";
import Gate from "@/components/gate";
import MemoryPicture from "@/components/memory-picture";
import { Camera } from "@/components/camera";
import { Pinned } from "@/components/pinned";
import { useDraft, useMe } from "@/components/shell";
import { Story } from "@/components/story";
import { api, Listen, Loading, Problem, useAction, useApi, useBackClose, type PostView } from "@/components/ui";
import { ROOMS } from "@/lib/options";
import type { Last } from "@/lib/room";
import { shrink } from "@/lib/shrink";

type Story = { id: number; story: string };
type Prompt = { id: number; topic: string; text: string };
type Room = "free" | "hobby" | "old";
type Data = { prompts: Prompt[]; posts: (PostView & { last: Last })[]; today: number; stories: Story[] };

const STEPS = [["사진", "사진을 골라 주세요"], ["이야기", "이야기를 써 주세요"], ["확인", "종류를 골라 올려 주세요"]];
const Tick = ({ className }: { className: string }) => <svg aria-hidden="true" viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.500 4.500 4.500L19 7.500" /></svg>;
// 어디까지 왔는지 보여준다. 마친 단계는 체크, 지금 단계는 크고 노란 동그라미라 색을 구분하기 어려워도 알 수 있다. 누르는 버튼이 아니다.
const Steps = ({ step }: { step: number }) => (
  <div className="-mx-5 -mt-1 border-b border-line bg-white px-5 pt-1.5 pb-2.5">
    <p className="sr-only">글쓰기 · {STEPS.length}단계 중 {step}단계</p>
    <ol aria-label="글쓰기 단계" className="isolate flex">
      {STEPS.map(([name], i) => {
        const at = i + 1, done = at < step, now = at === step;
        return (
          <li key={name} aria-current={now ? "step" : undefined} className="relative flex min-w-0 flex-1 flex-col items-center gap-1">
            {i ? <span aria-hidden="true" className={`absolute top-[calc(1.3rem-3px)] right-1/2 h-1.5 w-full ${at <= step ? "bg-bark" : "bg-line"}`} /> : null}
            <span className="relative z-[1] flex h-[2.6rem] items-center"><span className={`flex items-center justify-center rounded-full font-extrabold ${now ? "size-[2.6rem] border-4 border-bark bg-sun text-[1.4rem] text-ink" : done ? "size-[2.1rem] bg-bark text-white" : "size-[2.1rem] border-2 border-wheat bg-white text-[1.1rem] text-soft"}`}>{done ? <Tick className="size-[1.5rem]" /> : at}</span></span>
            <span className={`text-[max(19px,min(1.05rem,6vw))] leading-tight ${now ? "font-extrabold text-ink" : "text-soft"}`}>{name}{done ? <span className="sr-only"> 마침</span> : null}</span>
          </li>
        );
      })}
    </ol>
  </div>
);
const BIG = "min-h-[clamp(6rem,calc((100svh-19.5rem)/2),9rem)]! flex-col gap-2! text-[max(19px,min(1.25rem,7vw))]"; // 첫 단계에서 고르는 두 칸
// 한 화면에 한 가지씩 세 단계로 올린다. 보통 크기의 휴대폰에서는 단계마다 화면을 내리지 않아도 모두 보이게 한다. 앞 단계로 돌아가도 고른 사진과 쓴 글이 남는다.
// 사진은 골라도, 고르지 않아도 된다. 이야기는 한마디라도 있어야 이웃이 말을 걸 수 있다.
function Upload({ onDone, onClose }: { onDone: () => Promise<unknown>; onClose: () => void }) {
  const { me, setStep: setHeader } = useMe();
  const [step, setStep] = useState(1);
  const [pic, setPic] = useState<{ blob: Blob; url: string }>();
  const [text, setText] = useState("");
  const [topic, setTopic] = useState<Room>(); // 미리 골라 두면 일상 글도 취미로 올라가기 쉬워 직접 고르게 한다
  const [need, setNeed] = useState(false);
  const { busy, error, act } = useAction();
  const sent = useRef<number | null>(null);
  const [key] = useState(() => crypto.randomUUID()); // 두 번 눌러도 한 번만 올라간다
  // 첫 단계에서 나갈 때만 지워지므로 그때만 묻는다.
  useDraft(step === 1 && (!!pic || !!text.trim()));
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus({ preventScroll: true }); }, [step]); // 화면을 읽어 주는 기기가 새 단계를 알린다
  const go = (n: number) => { setStep(n); scrollTo(0, 0); };
  // '뒤로'는 한 단계씩 돌아간다. 휴대폰의 뒤로 가기도 같다.
  const toPhoto = useBackClose(step > 1, () => go(1));
  const toWrite = useBackClose(step > 2, () => go(2));
  useEffect(() => {
    setHeader({ close: [onClose, toPhoto, toWrite][step - 1] });
    return () => setHeader(null);
  }, [step, setHeader, onClose, toPhoto, toWrite]);
  const url = pic?.url;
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
  const photo = (size: string) => pic ? <img src={pic.url} alt="고른 사진" className={`w-full rounded-2xl bg-white object-contain ${size}`} /> : null;
  return (
    <section aria-label="올리기" className="flex grow flex-col gap-3">
      <Steps step={step} />
      <div className="flex items-center justify-between gap-3">
        <h1 ref={title} tabIndex={-1} className="min-w-0 outline-none!" style={{ boxShadow: "none" }}>{STEPS[step - 1][1]}</h1>
        {step === 2 && pic ? <img src={pic.url} alt="고른 사진" className="h-9 max-w-[30%] shrink-0 rounded-lg object-contain" /> : null}
      </div>
      {step === 1 ? (
        <>
          {photo("max-h-[clamp(6rem,calc(100svh-32rem),16rem)]")}
          <div className={pic ? "grid grid-cols-[repeat(auto-fit,minmax(min(7.4rem,100%),1fr))] gap-3" : "contents"}>
          <label className={`btn ${pic ? "line px-2!" : `main ${BIG}`} cursor-pointer has-focus-visible:outline-4 has-focus-visible:outline-coral`}>{pic ? null : <Camera className="size-[clamp(2.4rem,8svh,4rem)] shrink-0" />}{pic ? "다른 사진 고르기" : "사진 찍기·고르기"}
            <input id="snap" type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) choose(f); }} />
          </label>
          {pic ? <button className="btn line px-2!" disabled={busy} onClick={() => { sent.current = null; setPic(undefined); }}>사진 빼기</button> : null}
          </div>
          <Problem text={error} />
          {pic ? (
            <>
              {/* 사진을 고른 뒤에만 조심할 점을 알린다 */}
              <p>다른 분이 나온 사진은 그분께 먼저 여쭤봐 주세요.</p>
              <Pinned><button className="btn main w-full border-2 border-bark" disabled={busy} onClick={() => act(async () => go(2))}>다음: 이야기 쓰기</button></Pinned>
            </>
          ) : <button className={`btn line ${BIG}`} disabled={busy} onClick={() => act(async () => go(2))}><svg aria-hidden="true" viewBox="0 0 26 26" className="size-[clamp(2rem,6svh,3rem)] shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 22l1.500-6L17 4.500l4.500 4.500L10 20.500zM14 7.500l4.500 4.500" /></svg>사진 없이 쓰기</button>}
        </>
      ) : step === 2 ? (
          <Composer dictate side record={false} action="다음: 확인하기" draft={{ text, set: setText, next: () => go(3) }} />
      ) : (
        <>
          <div role="group" aria-label="이야기 종류" className="flex flex-col gap-2">
            <Problem text={need && !topic ? "취미와 일상 중 하나를 먼저 골라 주세요." : error} />
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(6.5rem,100%),1fr))] gap-3">
              {(["hobby", "free"] as const).map((r) => <button key={r} className={`btn text-[1.15rem] ${topic === r ? "border-2 border-bark bg-bark text-white" : "line"}`} aria-pressed={topic === r} disabled={busy} onClick={() => setTopic(r)}>{topic === r ? <Tick className="size-[1.4rem]" /> : null}{ROOMS[r]}</button>)}
            </div>
          </div>
          <div className="card gap-2! px-4! py-3!">
            <h2 className="text-[1rem]!">사랑방 회원들에게 이렇게 보여요</h2>
            <div className="flex items-start gap-3">
              <p className="min-w-0 flex-1 text-[1.1rem] leading-snug font-bold">{text.trim()}</p>
              {pic ? <img src={pic.url} alt="고른 사진" className="max-h-[clamp(3.5rem,calc(100svh-34rem),9rem)] max-w-[45%] shrink-0 rounded-xl object-contain" /> : null}
            </div>
          </div>
          <Pinned><button className="btn main w-full border-2 border-bark" disabled={busy} onClick={() => { if (!topic) { setNeed(true); return scrollTo(0, 0); } act(async () => { await api("POST", "posts", { text, mediaId: null, key, room: topic, photoId: await upload() }); await onDone(); }); }}>{busy ? "올리고 있어요…" : "이야기 올리기"}</button></Pinned>
        </>
      )}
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
      {telling ? <Composer dictate side record={false} key={prompt.id} audience="사랑방 회원들이 볼 수 있어요." action="내 추억 올리기" onSend={async (p) => { await api("POST", "posts", { ...p, promptId: prompt.id }); await onDone(); setTelling(false); }} /> : null}
      <p className="border-t border-line pt-4 font-bold">다른 옛 이야기 고르기</p>
      <div className="flex flex-wrap gap-3" role="group" aria-label="다른 추억">
        {data.prompts.filter((p) => p.id !== prompt.id).map((p) => <button key={p.id} className="chip border-wheat!" onClick={() => { setPick(p.id); setTelling(false); }}>{p.topic}</button>)}
      </div>
    </section>
  );
}

const KINDS = { all: "전체", hobby: ROOMS.hobby, free: ROOMS.free };
type Kind = keyof typeof KINDS;

// 이야기방: 취미와 일상 이야기를 나누는 곳. 올릴 때 둘 중 하나를 고른다.
export default function FreeRoom() {
  const { me } = useMe();
  const { data, error, reload } = useApi<Data>("room", 5000);
  const [old, setOld] = useState(false);
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState<Kind>("all");
  const [done, setDone] = useState(false);
  const close = useBackClose(adding, () => { setAdding(false); scrollTo(0, 0); });
  if (!data) return <Loading error={error} reload={reload} />;
  // 올리는 동안에는 올리기만 보여준다.
  if (adding) return <div className="page grow gap-3! pt-1! pb-0!"><Upload onClose={close} onDone={async () => { await reload(); setKind("all"); setDone(true); setAdding(false); scrollTo(0, 0); }} /></div>;
  const posts = data.posts.filter((p) => kind === "all" || p.room === kind);
  return (
    <div className="page grow gap-4! pt-0! pb-0!">
      <div className="-mx-5 flex flex-col gap-3 border-b border-line bg-white px-5 py-3">
        <div className="flex items-center gap-2">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-butter text-bark">{/* 홈에서 누른 찻잔 그림과 같다 */}<svg aria-hidden="true" viewBox="0 0 28 28" className="size-7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 11h15v6a6 6 0 0 1-6 6h-3a6 6 0 0 1-6-6zM20 12h1.5a3 3 0 0 1 0 6H20M10 4v3M15 4v3" /></svg></span>
          <h1 className="text-[1.3rem]!">이야기방</h1>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="종류">
          {(Object.keys(KINDS) as Kind[]).map((k) => <button key={k} className="chip gap-1.5 border-wheat! px-4! text-[1.05rem] font-bold! aria-pressed:border-bark! aria-pressed:bg-bark" aria-pressed={kind === k} onClick={() => setKind(k)}>{kind === k ? <Tick className="size-[1.2rem]" /> : null}{KINDS[k]}</button>)}
        </div>
      </div>
      {done ? <p role="status" className="rounded-2xl border-2 border-wheat bg-butter px-4 py-2 font-bold">이야기를 올렸어요.</p> : null}
      <section className="-mt-3">
        {posts.map((p) => <Story key={p.id} post={p} me={me.id} onDone={reload} named />)}
        {posts.length ? null : <p className="pt-4 text-soft">아직 이야기가 없어요. 첫 이야기를 들려주세요.</p>}
      </section>
      <button className="btn line" aria-expanded={old} onClick={() => setOld(!old)}>{old ? "옛 부산 이야기 접기" : "옛 부산 이야기 보기"}</button>
      {old ? <OldBusan data={data} onDone={reload} /> : null}
      {me.admin ? null : (
        // 화면을 내려도 하단 메뉴 위에 늘 떠 있다. 글의 버튼을 가리지 않게 '댓글 쓰기'와 같은 자리에 같은 모양으로 둔다
        <Pinned>
          <button className="btn main w-full border-2 border-bark text-[min(1.15rem,8vw)]" onClick={() => { setDone(false); setAdding(true); scrollTo(0, 0); }}>
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-7 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-5M17.600 3.600a2 2 0 1 1 2.800 2.800L11.800 15H9v-2.800z" /></svg>글쓰기
          </button>
        </Pinned>
      )}
    </div>
  );
}
