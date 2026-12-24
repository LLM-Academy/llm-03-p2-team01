"use client";
import { useEffect, useRef, useState } from "react";
import { useDictation } from "@/components/speech";
import { OpenNote } from "@/components/shell";
import { api, message, Problem, useAction } from "@/components/ui";
import { choose } from "@/lib/choose";
import { AGES, GUS, INTERESTS, RELATIONS, TIMES } from "@/lib/options";

const STEPS = ["불러 드릴 별명을 알려 주세요", "어떤 것을 좋아하세요?", "마지막으로 확인해 주세요"];

// 체크 표시가 달린 큰 선택 카드
function Pick({ id, on, label, onClick }: { id?: string; on: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" id={id} aria-pressed={on} onClick={onClick} className={`flex items-center gap-3 rounded-3xl border-2 p-4 text-left font-bold ${on ? "border-bark bg-butter text-umber" : "border-line bg-white"}`}>
      <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true" className="shrink-0"><circle cx="17" cy="17" r="15" fill={on ? "#60584c" : "#fff"} stroke={on ? "#60584c" : "#89734c"} strokeWidth="2.5" /><path d="m10.5 17.5 4.5 4.5 8.5-9" fill="none" stroke={on ? "#fff" : "#89734c"} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
      <span className="min-w-0">{label}</span>
    </button>
  );
}
// 한 화면에 모두 들어가도록 줄인 선택 칸
const Cell = ({ on, label, disabled = false, onClick }: { on: boolean; label: string; disabled?: boolean; onClick: () => void }) => (
  <button type="button" aria-pressed={on} disabled={disabled} onClick={onClick} className={`min-h-[48px] rounded-2xl border-2 px-0.5 leading-tight font-bold disabled:opacity-50 ${on ? "border-bark bg-bark text-white" : "border-line bg-white"}`}>{label}</button>
);
const GRID = "grid grid-cols-[repeat(auto-fit,minmax(min(5rem,100%),1fr))] gap-2";

export default function Onboarding() {
  const [step, setStep] = useState(0);
  const [f, setF] = useState({ over65: false, nick: "", interests: [] as string[], relation: "", talkTime: "", age: "", showAge: false, gu: "", showGu: false, recommend: false, agree: false, speech: false });
  const [stop, setStop] = useState("");
  const [asking, setAsking] = useState(false);
  const [heard, setHeard] = useState("");
  const { busy, act } = useAction();
  const title = useRef<HTMLHeadingElement>(null);
  // 듣는 동안 눌러서 고른 것도 지워지지 않게 늘 최신 값을 쓴다.
  const latest = useRef(f);
  useEffect(() => { latest.current = f; }, [f]);
  useEffect(() => { if (step) title.current?.focus(); scrollTo(0, 0); }, [step]);
  const set = (p: Partial<typeof f>) => { setF((o) => ({ ...o, ...p })); setStop(""); };
  const speech = useDictation((said) => {
    const { next: { interests, relation, talkTime, age, gu }, added, removed, full } = choose(said, latest.current);
    set({ interests, relation, talkTime, age, gu });
    setHeard([
      added.length ? `${added.join(", ")} 골랐어요.` : "", removed.length ? `${removed.join(", ")} 뺐어요.` : "",
      full ? "좋아하는 것은 세 개까지예요." : "", added.length || removed.length || full ? "" : "맞는 것을 찾지 못했어요. 아래에 보이는 낱말로 말씀해 주세요.",
    ].filter(Boolean).join(" "));
  }, setStop);
  const speak = () => { setStop(""); setHeard(""); if (f.speech) speech.start(); else setAsking(true); };
  const go = (n: number) => { setStop(""); setHeard(""); setAsking(false); setStep(n); };
  // 단계마다 기록을 남겨서 휴대폰·브라우저 뒤로 가기가 '이전'처럼 한 단계씩 돌아가게 한다.
  const later = useRef("");
  const forward = (n: number) => { history.pushState({ step: n }, ""); go(n); };
  const back = (n: number) => history.go(-n);
  useEffect(() => {
    const pop = (e: PopStateEvent) => {
      const s = (e.state as { step?: number } | null)?.step ?? 0;
      setStop(later.current); later.current = ""; setHeard(""); setAsking(false); setStep(s);
    };
    addEventListener("popstate", pop);
    return () => removeEventListener("popstate", pop);
  }, []);
  const missing = () =>
    step === 0 && !f.nick.trim() ? "불러 드릴 별명을 적어 주세요."
    : step === 0 && !f.over65 ? "사랑방은 만 65세 이상 어르신을 위한 곳이에요. 맞으시면 위를 눌러 주세요."
    : step === 1 && !f.interests.length ? "좋아하는 것을 하나 이상 골라 주세요."
    : step === 2 && !f.agree ? "보관에 동의하셔야 들어가실 수 있어요."
    : "";
  const next = () => {
    const m = missing();
    if (m) return setStop(m);
    if (step < STEPS.length - 1) return forward(step + 1);
    act(async () => {
      try {
        await api("POST", "members", f);
        location.assign("/");
      } catch (e) {
        const text = message(e);
        if (text.includes("별명")) { later.current = text; return back(step); }
        setStop(text);
      }
    });
  };
  const one = (k: "relation" | "talkTime", label: string, list: string[]) => <fieldset><legend className="mb-1 font-bold">{label}</legend><div className={GRID}>{list.map((v) => <Cell key={v} on={f[k] === v} label={v} onClick={() => set({ [k]: f[k] === v ? "" : v })} />)}</div></fieldset>;
  const pick = (k: "age" | "gu", label: string, list: string[]) => <label className="flex min-w-0 flex-col gap-1 font-bold">{label}<select id={k} className="field px-2! font-normal" value={f[k]} onChange={(e) => set(k === "age" ? { age: e.target.value, showAge: !!e.target.value && f.showAge } : { gu: e.target.value, showGu: !!e.target.value && f.showGu })}><option value="">선택 안 함</option>{list.map((a) => <option key={a}>{a}</option>)}</select></label>;
  const dots = (
    <div role="img" aria-label={`세 단계 중 ${step + 1}단계`} className="flex items-center justify-center gap-6">
      {STEPS.map((s, i) => <span key={s} className={`grid shrink-0 place-items-center rounded-full font-extrabold ${i === step ? "size-10 bg-sun text-ink" : `size-4 ${i < step ? "bg-bark" : "bg-line"}`}`}>{i === step ? i + 1 : ""}</span>)}
    </div>
  );
  const heading = <h1 ref={title} tabIndex={-1} className="text-center text-balance outline-none!" style={{ boxShadow: "none" }}>{STEPS[step]}</h1>;
  if (step === 1) {
    return (
      <form className="flex grow flex-col gap-2.5 bg-white px-5 py-2.5" onSubmit={(e) => { e.preventDefault(); next(); }}>
        {dots}
        {heading}
        {speech.on ? (
          <div className="flex flex-col gap-2 rounded-3xl bg-butter p-3">
            <p role="status" className="flex items-center justify-center gap-3 font-extrabold text-coral"><span className="pulse size-4 rounded-full bg-coral" />듣고 있어요</p>
            <p className="text-center">{speech.live || "“산책하고 노래 좋아하고, 오전이 좋아요”"}</p>
            <button type="button" className="btn main" onClick={speech.stop}>다 말했어요</button>
          </div>
        ) : asking ? (
          <div className="flex flex-col gap-2 rounded-3xl bg-butter p-3">
            <p>말씀을 글로 바꾸는 동안 목소리가 구글이나 애플 같은 브라우저 회사의 서버로 보내져요.</p>
            <button type="button" className="btn main" onClick={() => { setAsking(false); set({ speech: true }); speech.start(); }}>동의하고 말하기</button>
            <button type="button" className="btn plain" onClick={() => setAsking(false)}>눌러서 고를게요</button>
          </div>
        ) : (
          <>
            <button type="button" className="btn line bg-butter!" onClick={speak}>
              <svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true" className="shrink-0"><rect x="9" y="3" width="8" height="13" rx="4" fill="currentColor" /><path d="M5 12a8 8 0 0 0 16 0M13 20v3" /></svg>
              말로 고르기
            </button>
            {heard ? <p role="status" className="px-1 leading-tight font-bold text-umber">{heard}</p> : null}
          </>
        )}
        <Problem text={stop} />
        <fieldset>
          <legend className="mb-1 font-bold">좋아하는 것 <span className="font-normal text-soft">(세 개까지)</span></legend>
          <div className={GRID}>{INTERESTS.map((t) => { const on = f.interests.includes(t); return <Cell key={t} on={on} label={t} disabled={!on && f.interests.length >= 3} onClick={() => set({ interests: on ? f.interests.filter((x) => x !== t) : [...f.interests, t] })} />; })}</div>
        </fieldset>
        {one("relation", "만나고 싶은 이웃", RELATIONS)}
        {one("talkTime", "이야기하기 좋은 때", TIMES)}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(6.5rem,100%),1fr))] gap-2">{pick("age", "나이대", AGES)}{pick("gu", "사는 구·군", GUS)}</div>
        <div className="mt-auto grid grid-cols-[repeat(auto-fit,minmax(min(6.5rem,100%),1fr))] gap-2 pt-1">
          <button type="button" className="btn line" onClick={() => back(1)}>이전</button>
          <button className="btn main" disabled={speech.on}>다음</button>
        </div>
      </form>
    );
  }
  return (
    <>
      <div className="head items-center text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon.svg" alt="" width={56} height={56} className="rounded-full border-4 border-white" />
        <p className="text-[1.2rem] font-extrabold">사랑방에 오신 것을 환영해요</p>
        <p>실명과 상세 주소는 묻지 않아요.</p>
      </div>
      <form className="page sheet grow bg-white!" onSubmit={(e) => { e.preventDefault(); next(); }}>
        {dots}
        {heading}
        {step === 0 ? (
          <>
            <OpenNote />
            <input id="nick" aria-label="별명" className="field text-center text-[1.2rem]" maxLength={10} placeholder="예: 해운대댁" value={f.nick} onChange={(e) => set({ nick: e.target.value })} />
            <Pick id="over65" on={f.over65} label="저는 만 65세 이상이에요" onClick={() => set({ over65: !f.over65 })} />
          </>
        ) : (
          <>
            <Pick id="agree" on={f.agree} label="별명과 관심사, 내가 올린 이야기를 보관하는 데 동의해요. 언제든 지울 수 있어요." onClick={() => set({ agree: !f.agree })} />
            <p className="font-bold">아래는 고르지 않아도 돼요</p>
            <Pick id="recommend" on={f.recommend} label="비슷한 이웃을 서로 소개받을래요. 내 별명과 관심사, 올린 사진이 이웃에게 보여요." onClick={() => set({ recommend: !f.recommend })} />
            {f.age ? <Pick on={f.showAge} label={`나이대(${f.age})를 이웃 소개에 써도 돼요`} onClick={() => set({ showAge: !f.showAge })} /> : null}
            {f.gu ? <Pick on={f.showGu} label={`사는 곳(${f.gu})을 이웃 소개에 써도 돼요`} onClick={() => set({ showGu: !f.showGu })} /> : null}
          </>
        )}
        <Problem text={stop} />
        <div className="mt-auto flex flex-col gap-2">
          <button className="btn main w-full" disabled={busy}>{step === STEPS.length - 1 ? "사랑방 들어가기" : "다음"}</button>
          {step ? <button type="button" className="btn plain self-start" onClick={() => back(1)}>이전</button> : null}
        </div>
      </form>
    </>
  );
}
