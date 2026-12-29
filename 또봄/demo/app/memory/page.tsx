"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react";
import Composer from "@/components/composer";
import Gate from "@/components/gate";
import MemoryPicture from "@/components/memory-picture";
import { Camera } from "@/components/camera";
import { Pinned } from "@/components/pinned";
import { useBack, useDraft, useMe } from "@/components/shell";
import { Story } from "@/components/story";
import { api, Listen, Loading, Problem, useAction, useApi, useBackClose, type PostView } from "@/components/ui";
import type { Topic } from "@/lib/daily";
import { ROOMS } from "@/lib/options";
import type { Last } from "@/lib/room";
import { shrink } from "@/lib/shrink";

type Room = "free" | "hobby" | "old";
type Data = { posts: (PostView & { last: Last })[]; topic: Topic };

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
            <h2 className="text-[1rem]!">또봄 회원들에게 이렇게 보여요</h2>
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

// 오늘의 이야깃거리: 무슨 말을 할지 막막하지 않게 하루에 하나씩 주제를 건넨다. 이웃의 글이 첫 화면에 보이도록 작게 둔다.
// 닫으면 이 기기에서 그날 하루만 보이지 않고, 다음 날 새 주제와 함께 다시 나온다.
const CLOSED = "ttobom-topic-closed";
const dayNow = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
const closedToday = () => { try { return localStorage.getItem(CLOSED) === dayNow(); } catch { return false; } };
function Today({ topic: t, onTell }: { topic: Topic; onTell?: () => void }) {
  const [closed, setClosed] = useState(closedToday);
  if (closed) return null;
  const close = () => { try { localStorage.setItem(CLOSED, dayNow()); } catch { /* 저장하지 못하면 이번에만 닫는다 */ } setClosed(true); };
  return (
    <section aria-label="오늘의 이야깃거리" className="rounded-2xl bg-butter px-4 pb-3">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <p className="text-[.95rem] text-umber">오늘의 이야깃거리</p>
        <button type="button" className="-mr-2 flex min-h-12 items-center gap-1 px-2 font-bold text-umber" onClick={close}><svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18" /></svg>닫기</button>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="min-w-[min(7rem,100%)] flex-1 text-[1.05rem]!">{t.text}</h2>
        {onTell ? <button className="btn main px-3!" aria-label="이 주제로 이야기하기" onClick={onTell}>이야기하기</button> : null}
      </div>
    </section>
  );
}
// 주제에 답할 때는 사진과 종류를 고르지 않고 바로 말하거나 쓴다. 그만두려면 위의 '뒤로'를 누른다.
// 옛 부산 이야기는 쓰기 전에만 아래에 보여주고, 쓰는 칸이 열리면 감춰 화면을 내리지 않게 한다. 낮은 화면에서는 그림을 뺀다.
const Tell = ({ topic: t, onDone }: { topic: Topic; onDone: () => Promise<unknown> }) => (
  <div className="page grow gap-3! pt-1! pb-0!">
    <p className="font-bold text-soft">오늘의 이야깃거리</p>
    <h1 className="-mt-2 text-[1.3rem]!">{t.text}</h1>
    <Composer dictate side pin record={false} audience="또봄 회원들이 볼 수 있어요." action="이야기 올리기" onSend={async (p) => { await api("POST", "posts", { ...p, promptId: t.id }); await onDone(); }}>
      {t.story ? (
        <div className="flex flex-col gap-2 [.card:has(textarea)~&]:hidden">
          <div className="flex flex-wrap items-start gap-3">
            <div className="w-[8rem] max-w-full [@media(max-height:780px)]:hidden">
              <MemoryPicture id={t.id} className="w-full rounded-2xl" />
              <p className="text-[.95rem] leading-snug text-soft">실제 사진이 아닌 그림이에요.</p>
            </div>
            <p className="min-w-[min(7rem,100%)] flex-1 leading-snug">{t.story}</p>
          </div>
          <Listen text={t.story} label="옛이야기 듣기" />
        </div>
      ) : null}
    </Composer>
  </div>
);

const KINDS = { all: "전체", hobby: ROOMS.hobby, free: ROOMS.free };
type Kind = keyof typeof KINDS;

// 이야기방: 취미와 일상 이야기를 나누는 곳. 올릴 때 둘 중 하나를 고른다.
export default function FreeRoom() {
  const { me } = useMe();
  const { data, error, reload } = useApi<Data>("room", 5000);
  const [telling, setTelling] = useState<Topic>(); // 쓰는 동안 날이 바뀌어도 고른 주제가 그대로 남는다
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState<Kind>("all");
  const [done, setDone] = useState(false);
  const close = useBackClose(adding, () => { setAdding(false); scrollTo(0, 0); });
  useBack(!!telling, () => { setTelling(undefined); scrollTo(0, 0); });
  if (!data) return <Loading error={error} reload={reload} />;
  const posted = async () => { await reload(); setKind("all"); setDone(true); setAdding(false); setTelling(undefined); scrollTo(0, 0); };
  if (telling) return <Tell topic={telling} onDone={posted} />;
  // 올리는 동안에는 올리기만 보여준다.
  if (adding) return <div className="page grow gap-3! pt-1! pb-0!"><Upload onClose={close} onDone={posted} /></div>;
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
      <Today key={data.topic.id} topic={data.topic} onTell={me.admin ? undefined : () => { setDone(false); setTelling(data.topic); scrollTo(0, 0); }} />
      <section className="-mt-3">
        {posts.map((p) => <Story key={p.id} post={p} me={me.id} onDone={reload} named />)}
        {posts.length ? null : <p className="pt-4 text-soft">아직 이야기가 없어요. 첫 이야기를 들려주세요.</p>}
      </section>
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
