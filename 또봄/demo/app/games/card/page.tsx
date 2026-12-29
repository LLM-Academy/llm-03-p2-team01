"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Camera } from "@/components/camera";
import { Mic } from "@/components/composer";
import { useDraft, useMe } from "@/components/shell";
import { useDictation } from "@/components/speech";
import { Steps } from "@/components/steps";
import { api, Problem, useAction, useBackClose } from "@/components/ui";
import { BACKGROUNDS, CARD, drawCard, INKS, PHRASES } from "@/lib/card";
import { shrink } from "@/lib/shrink";

type Bg = { src: string; name: string };
const TITLES = ["배경을 골라 주세요", "넣을 글을 써 주세요", "그림이 완성됐어요"];
const PAIR = "grid grid-cols-[repeat(auto-fit,minmax(min(7rem,100%),1fr))] gap-3";

// 놀이방의 그림 만들기: 배경 고르기, 글 넣기, 완성의 세 단계다. 보통 크기의 휴대폰에서는 단계마다 화면을 내리지 않아도 모두 보인다.
// 그림은 기기 안에서 만든다. 이야기방에 올리기를 누를 때만 서버로 보낸다. 손님도 만들고 저장할 수 있다.
export default function CardMaker() {
  const { me, guest, setStep: setHeader } = useMe();
  const [step, setStep] = useState(1);
  const [bg, setBg] = useState<Bg>();
  const [text, setText] = useState("");
  const [ink, setInk] = useState(0);
  const [made, setMade] = useState<{ blob: Blob; url: string }>();
  const [saved, setSaved] = useState(false);
  const [posted, setPosted] = useState(false);
  const [need, setNeed] = useState("");
  const [asking, setAsking] = useState(false);
  const agreed = useRef(false);
  const sent = useRef<number | null>(null);
  const key = useRef("");
  const { busy, error, act } = useAction();
  const speech = useDictation((said) => setText((t) => `${t} ${said}`.trim().slice(0, CARD.limit)), setNeed);
  useDraft(step === 1 && !!text.trim() && !saved && !posted); // 첫 단계에서 나갈 때만 지워진다
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus({ preventScroll: true }); }, [step]); // 화면을 읽어 주는 기기가 새 단계를 알린다
  const go = (n: number) => { setNeed(""); setAsking(false); setStep(n); scrollTo(0, 0); };
  // '뒤로'는 한 단계씩 돌아간다. 휴대폰의 뒤로 가기도 같다.
  const toBg = useBackClose(step > 1, () => go(1));
  const toText = useBackClose(step > 2, () => go(2));
  useEffect(() => {
    if (step === 1) return;
    setHeader({ close: step === 2 ? toBg : toText });
    return () => setHeader(null);
  }, [step, setHeader, toBg, toText]);
  const [photo, url] = [bg?.src.startsWith("blob:") ? bg.src : undefined, made?.url];
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const pick = (b: Bg) => { setBg(b); go(2); };
  const make = (i: number) => act(async () => {
    const blob = await drawCard(bg!.src, text, INKS[i]);
    sent.current = null;
    key.current = crypto.randomUUID(); // 두 번 눌러도 한 번만 올라간다
    setInk(i);
    setSaved(false);
    setPosted(false);
    setMade({ blob, url: URL.createObjectURL(blob) });
    if (step !== 3) go(3);
  });
  const finish = () => { if (text.trim()) make(ink); else setNeed("넣을 글을 먼저 써 주세요."); };
  const speak = () => {
    setNeed("");
    if (me.speech || agreed.current) speech.start(); else setAsking(true);
  };
  const agree = () => {
    setAsking(false);
    agreed.current = true;
    speech.start();
    if (!guest) api("POST", "me/speech", { on: true }).catch(() => {});
  };
  const post = () => act(async () => {
    if (!sent.current) {
      const res = await fetch("/api/photo?for=story", { method: "POST", body: made!.blob }).catch(() => null);
      const out = await res?.json().catch(() => null);
      if (!res?.ok) throw new Error(out?.error ?? "그림을 올리지 못했어요. 다시 눌러 주세요.");
      sent.current = out.id as number;
    }
    await api("POST", "posts", { text: text.trim(), mediaId: null, key: key.current, room: "hobby", photoId: sent.current });
    setPosted(true);
  });

  return (
    <div className="page grow gap-3! pt-1! pb-3!">
      <Steps label="그림 만들기" names={["배경", "글", "완성"]} step={step} />
      <h1 ref={title} tabIndex={-1} className={step === 3 ? "sr-only" : "outline-none!"} style={{ boxShadow: "none" }}>{TITLES[step - 1]}</h1>
      {step === 1 ? (
        <>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(4.9rem,100%),1fr))] gap-x-3 gap-y-2">
            {BACKGROUNDS.map((b) => (
              <button key={b.id} type="button" disabled={busy} className="flex flex-col items-center gap-1 rounded-2xl border-2 border-wheat bg-white p-1.5 font-bold text-umber active:bg-butter" onClick={() => pick({ src: `/cards/${b.id}.jpg`, name: b.name })}>
                <img src={`/cards/${b.id}.jpg`} alt="" className="h-[clamp(3.5rem,calc((100svh-29.8rem)/2),8rem)] w-full rounded-xl object-cover object-bottom" />{b.name}
              </button>
            ))}
          </div>
          <label className="btn line cursor-pointer has-focus-visible:outline-4 has-focus-visible:outline-coral"><Camera className="size-9 shrink-0" />내 사진으로 만들기
            <input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) act(async () => pick({ src: URL.createObjectURL(await shrink(f)), name: "내 사진" })); }} />
          </label>
          <Problem text={error} />
        </>
      ) : step === 2 ? speech.on ? (
        <div className="card">
          <p role="status" className="flex items-center justify-center gap-3 text-[1.2rem] font-extrabold text-coral"><span className="pulse size-4 rounded-full bg-coral" />듣고 있어요</p>
          <p className="min-h-24 rounded-xl bg-cream px-4 py-3">{[text, speech.live].filter(Boolean).join(" ") || <span className="text-soft">천천히 말씀하시면 글자로 적어 드려요.</span>}</p>
          <button className="btn main" onClick={speech.stop}>다 말했어요</button>
        </div>
      ) : asking ? (
        <div className="card">
          <h2>말씀을 글로 바꿔 드릴까요?</h2>
          <p>글로 바꾸는 동안 목소리가 구글이나 애플 같은 브라우저 회사의 서버로 보내져요. 또봄에는 목소리가 남지 않아요.</p>
          <button className="btn main" onClick={agree}>동의하고 말하기</button>
          <button className="btn line" onClick={() => setAsking(false)}>직접 쓸게요</button>
        </div>
      ) : (
        <>
          <textarea aria-label="그림에 넣을 글" className="field h-[6.5rem] shrink-0 resize-none px-3! py-2!" maxLength={CARD.limit} value={text} placeholder="여기에 써 주세요" onChange={(e) => { setText(e.target.value); setNeed(""); }} />
          <Problem text={need || error} />
          {/* 글자판이 올라와도 가리지 않게 쓰는 칸 바로 밑에 둔다 */}
          <div className={PAIR}>
            <button className="btn main border-2 border-bark px-1!" disabled={busy} onClick={finish}>{busy ? "만들고 있어요…" : "그림 완성하기"}</button>
            <button className="btn line px-1!" disabled={busy} onClick={speak}><Mic />말로 쓰기</button>
          </div>
          <h2 className="text-[1.05rem]! [@media(max-height:780px)]:sr-only">골라서 넣기</h2>
          <div className={PAIR}>{PHRASES.map((t) => <button key={t} className="btn line px-1!" disabled={busy} onClick={() => { setText(t); setNeed(""); }}>{t}</button>)}</div>
        </>
      ) : made ? (
        <>
          <img src={made.url} alt={`${bg?.name} 배경에 “${text.trim()}”라고 쓴 그림`} className="mx-auto h-[clamp(9rem,calc(100svh-26.5rem),32rem)] max-w-full rounded-2xl object-contain" />
          <div role="group" aria-label="글자 색" className="grid grid-cols-[repeat(auto-fit,minmax(min(4.9rem,100%),1fr))] gap-3">
            {INKS.map((k, i) => <button key={k.name} aria-pressed={ink === i} disabled={busy} className={`btn px-1! ${ink === i ? "border-2 border-bark bg-bark text-white" : "line"}`} onClick={() => make(i)}>{k.name}</button>)}
          </div>
          <Problem text={error} />
          <div className={PAIR}>
            <a className="btn main border-2 border-bark px-2!" href={made.url} download="또봄-그림.jpg" onClick={() => setSaved(true)}>휴대폰에 저장</a>
            {!me.verified ? null : posted ? <Link className="btn line px-2!" href="/memory">이야기방 가기</Link> : <button className="btn line px-2!" disabled={busy} onClick={post}>이야기방에 올리기</button>}
          </div>
          {posted || saved ? <p role="status" className="text-center font-bold text-bark">{posted ? "이야기방에 올렸어요." : "저장했어요. 내려받은 파일에서 볼 수 있어요."}</p> : null}
        </>
      ) : null}
    </div>
  );
}
