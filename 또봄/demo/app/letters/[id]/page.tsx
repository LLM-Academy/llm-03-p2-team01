"use client";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Composer from "@/components/composer";
import { Pinned } from "@/components/pinned";
import { useMe } from "@/components/shell";
import { api, Envelope, letterDay, letterTime, Listen, Loading, Problem, stopSound, useAction, useApi, useBackClose, wakeVoice, WIDE, type Person, type Voice } from "@/components/ui";
import { REPORT_REASONS } from "@/lib/options";

const weekday = new Intl.DateTimeFormat("ko-KR", { weekday: "long", timeZone: "Asia/Seoul" });
type Letter = { id: number; mine: boolean; erasable: boolean; coming: boolean; sealed: boolean; text: string | null; voice: Voice; at: number; arrives: number | null };
type Box = { user: Person; wait: boolean; letters: Letter[] };
const PEEK = 700; // 봉투를 잠깐 보여준 뒤 저절로 연다
const OPEN = 1700; // 봉투가 열리고 편지지가 나오는 시간
const UNFOLD = 900; // 이어서 편지지가 다 펼쳐진 뒤에 읽기 시작한다
// 대화방을 연 탭. 새 편지 봉투가 보일 때 위의 '뒤로'를 누르면 그 탭으로 돌아간다. 다른 화면에서 왔으면 편지함으로 간다.
const FROM: Record<string, string | undefined> = { friends: "/friends", letters: "/letters" };
// 보낸 편지가 도착하는 때. 예: 오늘 오후 6시, 내일 아침 6시
const arriveText = (at: number) => `${letterDay(at) === letterDay(Date.now()) ? "오늘" : "내일"} ${letterTime(at).replace("오전", "아침").replace(":00", "시")}`;
const STAY = 2500; // 다 읽은 뒤 대화 화면으로 돌아가기까지

// 편지지 테마의 색. 이 화면에서만 쓴다.
const DESK = "bg-[#f4eadb]"; // 편지를 올려 둔 바탕
const FLAP = "#f7ecdb", FOLD = "#ead9bd", EDGE = "#b59a70"; // 봉투
// 줄 간격(--gap)에 맞춰 편지지의 줄을 긋는다. 색은 --rule이다.
const RULED = "bg-[repeating-linear-gradient(transparent_0_calc(var(--gap)-2px),var(--rule)_calc(var(--gap)-2px)_var(--gap))]";
// 봉투를 붙인 빨간 밀랍과 하트
const Heart = () => <><circle cx="60" cy="46" r="16" fill="#b8322a" /><path d="M60 55c-7-4.5-10-7.8-10-11.5a5.4 5.4 0 0 1 10-3 5.4 5.4 0 0 1 10 3c0 3.7-3 7-10 11.5z" fill="#fdeee4" /></>;
// 우표. 받은 편지에는 꽃, 내가 쓴 편지에는 잎을 그린다.
const Stamp = ({ mine }: { mine: boolean }) => (
  <svg width="52" height="60" viewBox="0 0 52 60" className="shrink-0" aria-hidden="true">
    <rect x="1.5" y="1.5" width="49" height="57" fill="#fff" stroke="#d9cfbc" strokeWidth="3" strokeDasharray="3 3" />
    <rect x="6" y="6" width="40" height="48" fill={mine ? "#e6f0e4" : "#fdeae4"} stroke={mine ? "#4c7355" : "#c1452f"} strokeWidth="2" />
    {mine ? (
      <g fill="#6b9a5f"><path d="M26 46V18" stroke="#4c7355" strokeWidth="2" /><path d="M26 42c-9 0-11-5-11-9 7 0 11 3 11 9zM26 42c9 0 11-5 11-9-7 0-11 3-11 9zM26 31c-8 0-10-5-10-8 6 0 10 3 10 8zM26 31c8 0 10-5 10-8-6 0-10 3-10 8zM26 21c-4-3-4-7 0-10 4 3 4 7 0 10z" /></g>
    ) : (
      <g><path d="M26 34v14M26 44c5 0 8-2 9-5" fill="none" stroke="#4c7355" strokeWidth="2" />{[0, 72, 144, 216, 288].map((d) => <ellipse key={d} cx="26" cy="18.5" rx="5" ry="6.5" fill="#e0607a" transform={`rotate(${d} 26 26)`} />)}<circle cx="26" cy="26" r="4" fill="#ffcc00" /></g>
    )}
  </svg>
);
// 편지지의 맨 윗줄: 받는 사람, 소인, 우표
const Top = ({ to, at, mine = false }: { to: string; at: number; mine?: boolean }) => (
  <div className="flex flex-wrap items-center justify-end gap-2">
    <p className="min-w-0 flex-[1_1_5.5rem] font-bold">{to} 님께,</p>
    <p className="w-min -rotate-6 [overflow-wrap:normal] rounded-[50%] border-2 border-wheat px-2 py-1.5 text-center text-[max(19px,.95rem)] leading-none font-bold text-soft">{letterTime(at)}</p>
    <Stamp mine={mine} />
  </div>
);
// 맨 위 '뒤로' 줄에 겹쳐 놓는다. 보이지 않는 첫 칸이 '뒤로' 자리를 비운다. 글자를 크게 키워 한 줄에 들어가지 않으면 다음 줄로 내려간다.
const Bar = ({ title }: { title: string }) => (
  <div className="pointer-events-none sticky top-0 z-20 -mt-[calc(max(56px,2.8rem)+1rem)] flex flex-wrap items-center gap-x-1.5 border-b-2 border-line bg-[linear-gradient(transparent_calc(max(56px,2.8rem)+1rem),var(--color-cream)_0)] py-2 pr-2 pl-5">
    <span aria-hidden="true" className="btn line invisible"><span className="w-[14px]" />뒤로</span>
    <h1 className="line-clamp-2 min-w-0 flex-[1_1_3.2rem] text-center text-[max(19px,min(1.05rem,5.2vw))]!">{title}</h1>
  </div>
);
// 대화창에 도착하는 닫힌 봉투
const Sealed = ({ width = 132 }: { width?: number }) => (
  <svg width={width} height={width * 0.7} className="max-w-full" viewBox="0 0 120 84" aria-hidden="true" stroke={EDGE} strokeWidth="2" strokeLinejoin="round">
    <rect x="4" y="4" width="112" height="76" rx="6" fill={FLAP} /><path d="M5 78l55-36 55 36" fill={FOLD} /><path d="M5 8l55 40L115 8" fill={FLAP} /><g stroke="none"><Heart /></g>
  </svg>
);
// 큰 봉투. 닫힌 모습은 Sealed와 같고, 바깥에 opening이 붙으면 그 자리에서 열려 접힌 편지지가 뒷면과 앞면 사이로 나온다.
const FOLDED = 0.88; // 봉투 너비에 대한 접힌 편지지의 너비
function Cover({ seat }: { seat: React.Ref<HTMLSpanElement> }) {
  const sheet = (z: string, body: React.ReactNode) => <svg className={`${z} absolute inset-0 size-full overflow-visible`} viewBox="0 0 120 84" stroke={EDGE} strokeWidth="2" strokeLinejoin="round">{body}</svg>;
  return (
    <span ref={seat} className="cover relative isolate block h-[175px] w-[250px] max-w-full shrink-0" aria-hidden="true">
      {sheet("fade", <rect x="4" y="4" width="112" height="76" rx="6" fill={FOLD} />)}
      {sheet("flap z-3", <path className="fade" d="M5 8l55 40L115 8" fill={FLAP} />)}
      <span className="slip absolute top-1/2 left-1/2 rounded-lg border-2 border-line bg-white" style={{ width: `${FOLDED * 100}%`, height: 64 }} />
      {sheet("fade z-2", <><rect x="4" y="4" width="112" height="76" rx="6" fill={FLAP} /><path d="M5 78l55-36 55 36" fill={FOLD} /></>)}
      {sheet("heart z-4", <g stroke="none"><Heart /></g>)}
    </span>
  );
}

// 대화창 맨 위의 '메뉴'. 아래에서 올라오는 창에 신고, 차단하기, 대화방 나가기를 모은다. 고르면 같은 창에서 한 번 더 묻는다.
// 신고는 받은 편지 한 통을 골라서 한다. 받은 편지가 한 통이면 고르지 않고 바로 이유를 묻는다.
type Step = "menu" | "pick" | "reason" | "done" | "block" | "leave";
function RoomMenu({ user, id, got }: { user: Person; id: string; got: Letter[] }) {
  const router = useRouter();
  const [step, setStep] = useState<Step | null>(null);
  const [target, setTarget] = useState(0);
  const { busy, error, act } = useAction();
  const dismiss = useBackClose(!!step, () => setStep(null));
  const show = useCallback((el: HTMLDialogElement | null) => { if (el && !el.open) el.showModal(); }, []);
  const done = () => { router.push("/letters"); setStep(null); }; // 다른 화면으로 가므로 남긴 기록은 지우지 않는다
  const back = () => setStep("menu");
  const report = (l: Letter) => { setTarget(l.id); setStep("reason"); };
  const title = { menu: "대화방 관리", pick: "어느 편지를 신고할까요?", reason: "어떤 점이 불편하셨어요?", done: "신고를 접수했어요", block: "", leave: "" }[step ?? "menu"];
  return (
    <>
      <button className="btn pointer-events-auto flex-col gap-0! bg-butter px-1.5! py-0! text-[max(19px,.95rem)] leading-tight text-umber" aria-haspopup="dialog" onClick={back}>
        <svg width="26" height="12" viewBox="0 0 26 12" fill="currentColor" aria-hidden="true"><circle cx="4" cy="6" r="3" /><circle cx="13" cy="6" r="3" /><circle cx="22" cy="6" r="3" /></svg>메뉴
      </button>
      {step ? (
        <dialog ref={show} aria-label="대화방 관리" className="pointer-events-auto mx-auto mt-auto mb-0 max-h-[88dvh] w-full max-w-[30rem] overflow-y-auto rounded-t-3xl bg-cream p-0 text-ink backdrop:bg-ink/60" onCancel={(e) => { e.preventDefault(); dismiss(); }} onClick={(e) => { if (e.target === e.currentTarget) dismiss(); }}>
          <div className="flex flex-col gap-3 px-5 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
            {title ? <h2 className="text-center text-[1.35rem]!">{title}</h2> : null}
            {step === "menu" ? (
              <>
                {got.length ? <button className="btn line text-[1.15rem]" onClick={() => { if (got.length > 1) setStep("pick"); else report(got[0]); }}>편지 신고하기</button> : null}
                <button className="btn line text-[1.15rem] text-coral!" onClick={() => setStep("block")}>{user.nick} 님 차단하기</button>
                <button className="btn line text-[1.15rem] text-coral!" onClick={() => setStep("leave")}>대화방 나가기</button>
              </>
            ) : null}
            {step === "pick" ? got.map((l) => (
              <button key={l.id} className="rounded-2xl border-2 border-wheat bg-white px-4 py-2 text-left" onClick={() => report(l)}>
                <span className="block text-[.95rem] text-soft">{letterDay(l.at)} {letterTime(l.at)}</span>
                <span className="line-clamp-2 font-bold">{l.text ?? "예전에 남긴 목소리"}</span>
              </button>
            )) : null}
            {step === "reason" ? REPORT_REASONS.map((reason) => (
              <button key={reason} className="btn line" disabled={busy} onClick={() => act(async () => { await api("POST", "reports", { kind: "message", target, reason }); setStep("done"); })}>{reason}</button>
            )) : null}
            {step === "done" ? <><p role="status" className="text-center">운영자가 확인할게요. 연락을 받고 싶지 않으시면 차단할 수 있어요.</p><button className="btn line text-coral!" onClick={() => setStep("block")}>{user.nick} 님 차단하기</button></> : null}
            {step === "block" ? <Ask title={`${user.nick} 님을 차단할까요?`} yes="차단하기" onYes={async () => { await api("POST", "blocks", { userId: user.id }); done(); }} onNo={back} /> : null}
            {step === "leave" ? <Ask title="대화방에서 나갈까요?" yes="나가기" onYes={async () => { await api("POST", `mailbox/${id}/leave`, {}); done(); }} onNo={back} /> : null}
            <Problem text={error} />
            {step === "block" || step === "leave" ? null : <button className="btn bg-butter text-[1.15rem] text-umber" onClick={dismiss}>닫기</button>}
          </div>
        </dialog>
      ) : null}
    </>
  );
}
// 내가 보낸 편지 지우기. 누르면 차단하기와 같은 칸이 버튼 아래에 열린다.
function Erase({ id, nick, onDone }: { id: number; nick: string; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const dismiss = useBackClose(open, () => setOpen(false));
  const spot = useRef<HTMLDivElement>(null);
  useEffect(() => { if (open) spot.current?.scrollIntoView({ block: "center" }); }, [open]); // 하단 메뉴에 가리지 않게 한다
  return (
    <div ref={spot} className="flex w-full flex-col items-end gap-2">
      <button className="btn plain text-[1.15rem]" aria-expanded={open} onClick={() => { if (open) dismiss(); else setOpen(true); }}>편지 지우기</button>
      {open ? <Ask title={`${nick}님한테도 사라져요. 지울까요?`} yes="지우기" onYes={async () => { await api("DELETE", `letters/${id}`); onDone(); dismiss(); }} onNo={dismiss} /> : null}
    </div>
  );
}
function Ask({ title, yes, onYes, onNo }: { title: string; yes: string; onYes: () => Promise<unknown>; onNo: () => void }) {
  const { busy, error, act } = useAction();
  return (
    <div role="group" aria-label={title} className="flex w-full flex-col gap-3 rounded-2xl bg-butter p-4">
      <p role="status" className="text-[1.2rem] font-bold">{title}</p>
      <div className={WIDE}>
        <button className="btn" disabled={busy} onClick={() => act(onYes)}>{yes}</button>
        <button className="btn" disabled={busy} onClick={onNo}>아니요</button>
      </div>
      <div className="rounded-xl bg-white empty:hidden"><Problem text={error} /></div>
    </div>
  );
}

// 새 편지가 있는 대화에 들어오면 편지가 저절로 펼쳐져 읽어 준 뒤 대화창에 글로 남는다. 여러 통이면 먼저 온 것부터 이어서 연다.
// 새 편지가 없으면 바로 대화창이 열린다. 대화창을 보는 중에 온 편지는 말풍선 자리에 봉투로 오고, 눌러야 열린다.
export default function Letters() {
  const { id } = useParams<{ id: string }>();
  const { me, refresh, setStep } = useMe();
  const router = useRouter();
  const from = FROM[useSearchParams().get("from") ?? ""] ?? "/letters";
  const { data, error, reload } = useApi<Box>(`mailbox/${id}`, 5000);
  const [fresh, setFresh] = useState(true); // 들어와서 새 편지를 아직 다 열지 않았다
  const [opening, setOpening] = useState(false); // 봉투가 그 자리에서 열리는 중
  const seat = useRef<HTMLSpanElement>(null); // 큰 봉투
  const paper = useRef<HTMLElement>(null); // 펼친 편지지
  const words = useRef<HTMLParagraphElement>(null); // 펼친 편지의 글
  const lift = useRef({ y: 0, width: 0 }); // 화면에서 큰 봉투의 세로 가운데와 접힌 편지지의 너비
  const [reading, setReading] = useState(0);
  const [finished, setFinished] = useState(false);
  const [last, setLast] = useState(0); // 방금 읽은 편지. 돌아왔을 때 그 자리를 보여준다
  const [writing, setWriting] = useState(false);
  const { busy, error: problem, act } = useAction();
  // 위의 '뒤로'와 휴대폰 뒤로 가기는 편지지나 편지 쓰기를 닫고 대화 화면으로 돌아온다.
  const closeLetter = useBackClose(!!reading, () => { stopSound(); setFinished(false); setReading(0); });
  const closeWriting = useBackClose(writing, () => setWriting(false));
  const close = writing ? closeWriting : reading ? closeLetter : null;
  const sealed = data?.letters.filter((l) => l.sealed) ?? [];
  const arriving = opening || (fresh && (!!sealed.length || busy)); // 새 편지의 큰 봉투가 보인다
  // 대화창에는 '뒤로'를 두지 않고 하단 메뉴로 나간다. 봉투가 보일 때부터 편지를 읽는 동안과 편지를 쓰는 동안에만 둔다.
  useEffect(() => {
    if (!close && !arriving) return;
    setStep({ close: close ?? (() => router.push(from)) });
    return () => setStep(null);
  }, [close, arriving, from, router, setStep]);
  useEffect(() => {
    if (!finished) return;
    const t = setTimeout(closeLetter, STAY);
    return () => clearTimeout(t);
  }, [finished, closeLetter]);
  if (data && fresh && !reading && !busy && !sealed.length) setFresh(false);
  const open = (l: Letter) => act(async () => {
    await api("POST", `letters/${l.id}/open`, {});
    await reload();
    refresh();
    setLast(l.id);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setOpening(true);
      await new Promise((r) => setTimeout(r, OPEN));
      const box = seat.current?.getBoundingClientRect();
      if (box) lift.current = { y: (box.top + box.bottom) / 2, width: box.width * FOLDED };
      setOpening(false);
    }
    setReading(l.id);
  });
  // 읽는 화면의 편지지가 봉투가 있던 자리에서 이어서 펼쳐지게 한다.
  useLayoutEffect(() => {
    const el = paper.current, box = el?.parentElement?.getBoundingClientRect();
    if (!el || !box || !lift.current.y) return;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    el.style.setProperty("--from", `${lift.current.y - box.top - Math.min(box.height / 2, 8 * rem)}px`);
    el.style.setProperty("--fit", `${lift.current.width / el.offsetWidth}`);
  }, [reading]);
  // 새 편지는 화면을 내리지 않고 다 보이게 한다. 넘치면 글자를 조금씩 줄이되 다른 화면의 글보다 작게 하지는 않는다. 그래도 넘치는 긴 편지만 화면을 내려 읽는다.
  useLayoutEffect(() => {
    if (!reading) return;
    const fit = () => {
      for (const size of [1.4, 1.3, 1.2, 1.1]) {
        if (!words.current) return;
        words.current.style.fontSize = `${size}rem`;
        if (document.body.offsetHeight <= innerHeight) return;
      }
    };
    fit();
    addEventListener("resize", fit);
    return () => removeEventListener("resize", fit);
  }, [reading]);
  // 열지 못하면 저절로 다시 하지 않고 봉투를 눌러 열게 한다.
  const next = fresh && !reading && !busy && !problem ? sealed.at(-1) : undefined;
  const openNext = useRef(() => {});
  useEffect(() => { openNext.current = () => { if (next) open(next); }; });
  useEffect(() => {
    if (!next?.id) return;
    const t = setTimeout(() => openNext.current(), PEEK);
    return () => clearTimeout(t);
  }, [next?.id]);
  const spotId = sealed[0]?.id ?? last; // 새로 온 봉투가 있으면 그 자리를 먼저 보여준다
  const count = data?.letters.length ?? 0;
  useEffect(() => {
    // 뒤로 가기로 닫으면 브라우저가 예전 위치로 되돌리므로 그 뒤에 옮긴다.
    const t = setTimeout(() => {
      const spot = document.getElementById(`letter-${spotId}`);
      if (reading || writing || opening) scrollTo(0, 0);
      else if (spot) spot.scrollIntoView({ block: "center" });
      else scrollTo(0, document.body.scrollHeight);
    }, 60);
    return () => clearTimeout(t);
  }, [reading, writing, opening, spotId, count, fresh]);
  if (!data || error) return <Loading error={error} reload={reload} />;
  const { user } = data;
  const letters = [...data.letters].reverse(); // 새 편지가 맨 아래에 온다
  const coming = data.letters.find((l) => l.mine)?.arrives; // 방금 보낸 편지가 도착할 때

  if (writing) return (
    <div className="page">
      <h1>{user.nick} 님께 편지 쓰기</h1>
      <Composer dictate letter tidy action="편지 보내기" placeholder="하고 싶은 이야기를 적어 주세요" onSend={async (p) => { await api("POST", `mailbox/${id}/letters`, p); await reload(); setLast(0); closeWriting(); }} />
    </div>
  );

  const letter = letters.find((l) => l.id === reading);
  if (reading) return letter ? (
    // 대화창과 같은 편지지다. 편지는 맨 윗줄과 버튼 줄 사이의 가운데에 오고, 버튼은 늘 하단 메뉴 바로 위에 보인다.
    <>
      <Bar title={`${user.nick} 님이 보낸 편지`} />
      <div className={`page grow gap-3! pt-3! pb-0! ${DESK}`}>
        <div className="flex grow flex-col justify-center text-[1.2rem]">
          <div className="letter">
            <article ref={paper} className="unfold flex flex-col gap-2 rounded-3xl border-2 border-line bg-[#fffdf8] px-4 py-3 shadow-md">
              <Top to={me.nick} at={letter.at} />
              <p ref={words} className={`leading-[1.6em] whitespace-pre-wrap ${RULED} [--gap:1.6em] [--rule:#e6dccb]`}>{letter.text ?? "예전에 남긴 목소리예요."}</p>
              <p className="text-right font-bold text-soft">- {user.nick} 올림</p>
            </article>
          </div>
        </div>
        {/* 안내가 나와도 편지가 밀리지 않게 '뒤로' 줄 아래에 띄운다. */}
        {finished ? <p role="status" className="fixed inset-x-5 top-[calc(max(56px,2.8rem)+1rem)] z-10 mx-auto max-w-[27.5rem] rounded-2xl bg-honey px-4 py-3 font-bold text-umber shadow-lg">다 읽어 드렸어요. {fresh && sealed.length ? "다음 편지를 보여 드릴게요." : "대화 화면으로 돌아갈게요."}</p> : null}
        <Pinned>
          <div className="after -mx-2 grid grid-cols-[repeat(auto-fit,minmax(min(4.4rem,45%),1fr))] gap-2 [&>button]:px-1! [&>button]:leading-tight">
            <Listen auto={UNFOLD} text={letter.text} voice={letter.voice} label="다시 듣기" onStart={() => setFinished(false)} onEnd={() => setFinished(true)} />
            {letter.voice ? null : <Listen text={letter.text} rate={0.65} label="천천히 듣기" onStart={() => setFinished(false)} onEnd={() => setFinished(true)} />}
            <button className="btn main" onClick={closeLetter}>다 봤어요</button>
          </div>
        </Pinned>
      </div>
    </>
  ) : (
    <div className="page">
      <h1>지워진 편지예요</h1>
      <button className="btn line" onClick={closeLetter}>대화 화면으로 돌아가기</button>
    </div>
  );

  if (arriving) return (
    <div className="page grow">
      <h1>{user.nick} 님의 편지가 왔어요</h1>
      <button className={`flex grow flex-col items-center justify-center gap-5 rounded-3xl border-2 border-sun bg-white px-5 py-10 text-[1.3rem] font-extrabold ${opening ? "opening card-fade" : ""}`} disabled={busy || !sealed.length} onClick={() => { wakeVoice(); open(sealed.at(-1)!); }}><Cover seat={seat} />{problem ? "편지를 눌러보세요!" : "편지를 열고 있어요…"}</button>
      <Problem text={problem} />
      {problem ? <button className="btn plain" onClick={() => setFresh(false)}>지난 편지 먼저 보기</button> : null}
    </div>
  );

  return (
    <>
    {/* '뒤로' 없이 이름과 메뉴만 둔다. 글자를 크게 키워 한 줄에 들어가지 않으면 다음 줄로 내려간다. */}
    <div className="sticky top-0 z-20 flex flex-wrap items-center gap-x-1.5 border-b-2 border-line bg-cream py-2 pr-2 pl-5">
      <h1 className="line-clamp-2 min-w-0 flex-[1_1_3.2rem] text-[max(19px,min(1.05rem,5.2vw))]!">{user.nick} 님과의 편지함</h1>
      <RoomMenu user={user} id={id} got={data.letters.filter((l) => !l.mine && !l.sealed)} />
    </div>
    {/* 한 통마다 편지지 한 장이다. 대화창의 글자는 다른 화면보다 3포인트 크고, 편지 글은 그보다 더 크다. 받은 편지는 흰 종이, 내가 쓴 편지는 노란 종이다. */}
    <div className={`page grow gap-5! pt-4! text-[1.2rem] ${DESK}`}>
      <p className="text-[1rem] leading-snug text-soft">두 분만 볼 수 있어요. 돈이나 인증번호를 달라고 하면 위의 ‘메뉴’에서 신고해 주세요.</p>
      {letters.length ? null : <p className="text-soft">아직 편지가 없어요. 첫 편지를 써 보세요.</p>}
      <ol className="flex flex-col gap-5">
        {letters.map((l, i) => {
          return (
            <Fragment key={l.id}>
              {i && letterDay(letters[i - 1].at) === letterDay(l.at) ? null : (
                <li className="flex items-center gap-3 before:h-0.5 before:grow before:bg-line after:h-0.5 after:grow after:bg-line"><span className="rounded-full bg-[#eadfca] px-4 text-[1.05rem] font-bold text-umber">{letterDay(l.at)} {weekday.format(l.at)}</span></li>
              )}
              <li id={`letter-${l.id}`} className="flex max-w-full flex-col gap-2">
                {l.sealed ? (
                  <button className="flex w-full flex-col items-center gap-2 rounded-3xl border-2 border-sun bg-[#fffdf8] px-5 py-4 font-bold shadow-md" disabled={busy} onClick={() => { wakeVoice(); open(l); }}><Sealed />편지를 눌러보세요!</button>
                ) : (
                  <article aria-label={l.mine ? "내가 쓴 편지" : `${user.nick} 님이 쓴 편지`} className={`flex flex-col gap-3 rounded-3xl border-2 px-4 py-4 shadow-md ${l.mine ? "border-[#ecd48a] bg-[#fff6d9]" : "border-line bg-[#fffdf8]"}`}>
                    <Top to={l.mine ? user.nick : me.nick} at={l.at} mine={l.mine} />
                    <p className={`text-[1.4rem] leading-[1.7em] whitespace-pre-wrap ${RULED} [--gap:1.7em] ${l.mine ? "[--rule:#ecd9a0]" : "[--rule:#e6dccb]"}`}>{l.text ?? "예전에 남긴 목소리"}</p>
                    <p className="text-right font-bold text-soft">- {l.mine ? "나" : user.nick} 올림</p>
                    {l.mine && l.text ? null : <div className="border-t-2 border-dashed border-line pt-3 [&>button]:w-full [&>button]:flex-row! [&>button]:gap-2! [&>button]:border-2 [&>button]:border-line [&>button]:bg-[#f6eddf] [&>button]:text-[1.15rem]"><Listen speaker label="편지 읽어주기" text={l.text} voice={l.voice} /></div>}
                  </article>
                )}
                {l.coming ? <p role="status" className="flex min-h-14 items-center justify-end px-2 text-[1.05rem] font-bold text-soft">편지가 오는 중···</p> : null}
                {l.arrives ? <p className="px-2 text-right text-[1.05rem] font-bold text-soft">{arriveText(l.arrives)}에 도착해요</p> : null}
                {l.mine && l.erasable ? <Erase id={l.id} nick={user.nick} onDone={reload} /> : null}
              </li>
            </Fragment>
          );
        })}
      </ol>
      <Problem text={problem} />
      {data.wait ? (
        <section aria-labelledby="wait" className="mt-auto flex flex-col items-center gap-3 rounded-3xl border-2 border-line bg-[#fffdf8] p-5 text-center shadow-md">
          <Sealed width={150} />
          <h2 id="wait" role="status" className="text-balance">{user.nick} 님께 편지를 잘 보냈어요.</h2>
          {coming ? <p className="font-bold text-umber">{arriveText(coming)}에 도착해요.</p> : null}
          <p className="text-[1.05rem] leading-snug text-balance text-soft">편지는 하루에 한 번씩 주고받아요. {user.nick} 님의 편지가 오거나 내일이 되면 다시 쓸 수 있어요.</p>
          <Link className="btn main w-full text-[1.15rem]" href="/memory">다른 이웃 소식 보기</Link>
        </section>
      ) : <button className="btn main mt-auto min-h-16! text-[max(19px,min(1.55rem,8vw))] [&>svg]:size-[34px]" onClick={() => { stopSound(); setWriting(true); }}><Envelope />편지 쓰기</button>}
    </div>
    </>
  );
}
