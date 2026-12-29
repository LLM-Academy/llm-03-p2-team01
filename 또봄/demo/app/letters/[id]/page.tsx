"use client";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import Composer from "@/components/composer";
import Portrait from "@/components/portrait";
import { useMe } from "@/components/shell";
import { api, Envelope, letterDay, letterTime, Listen, Loading, Problem, Safety, stopSound, useAction, useApi, useBackClose, wakeVoice, WIDE, type Person, type Voice } from "@/components/ui";

type Letter = { id: number; mine: boolean; erasable: boolean; coming: boolean; sealed: boolean; text: string | null; voice: Voice; at: number; arrives: number | null };
type Box = { user: Person; wait: boolean; letters: Letter[] };
const PEEK = 700; // 봉투를 잠깐 보여준 뒤 저절로 연다
const OPEN = 1700; // 봉투가 열리고 편지지가 나오는 시간
const UNFOLD = 900; // 이어서 편지지가 다 펼쳐진 뒤에 읽기 시작한다
// 대화방을 연 탭. 위의 '뒤로'를 누르면 그 탭으로 돌아간다. 다른 화면에서 왔으면 바로 앞 화면으로 간다.
const FROM: Record<string, string | undefined> = { friends: "/friends", letters: "/letters" };
// 보낸 편지가 도착하는 때. 예: 오늘 오후 6시, 내일 아침 6시
const arriveText = (at: number) => `${letterDay(at) === letterDay(Date.now()) ? "오늘" : "내일"} ${letterTime(at).replace("오전", "아침").replace(":00", "시")}`;
const STAY = 2500; // 다 읽은 뒤 대화 화면으로 돌아가기까지

const Heart = () => <path d="M60 58c-9-6-13-10-13-15a7 7 0 0 1 13-4 7 7 0 0 1 13 4c0 5-4 9-13 15z" fill="var(--color-coral)" />;
// 대화창에 도착하는 닫힌 봉투
const Sealed = ({ width = 132 }: { width?: number }) => (
  <svg width={width} height={width * 0.7} className="max-w-full" viewBox="0 0 120 84" aria-hidden="true" stroke="var(--color-wheat)" strokeWidth="3" strokeLinejoin="round">
    <rect x="4" y="4" width="112" height="76" rx="6" fill="var(--color-butter)" /><path d="M5 8l55 40L115 8" fill="var(--color-honey)" /><g stroke="none"><Heart /></g>
  </svg>
);
// 큰 봉투. 닫힌 모습은 Sealed와 같고, 바깥에 opening이 붙으면 그 자리에서 열려 접힌 편지지가 뒷면과 앞면 사이로 나온다.
const FOLDED = 0.88; // 봉투 너비에 대한 접힌 편지지의 너비
function Cover({ seat }: { seat: React.Ref<HTMLSpanElement> }) {
  const sheet = (z: string, body: React.ReactNode) => <svg className={`${z} absolute inset-0 size-full overflow-visible`} viewBox="0 0 120 84" stroke="var(--color-wheat)" strokeWidth="3" strokeLinejoin="round">{body}</svg>;
  return (
    <span ref={seat} className="cover relative isolate block h-[175px] w-[250px] max-w-full shrink-0" aria-hidden="true">
      {sheet("fade", <rect x="4" y="4" width="112" height="76" rx="6" fill="var(--color-honey)" />)}
      {sheet("flap z-3", <path className="fade" d="M5 8l55 40L115 8" fill="var(--color-honey)" />)}
      <span className="slip absolute top-1/2 left-1/2 rounded-lg border-2 border-line bg-white" style={{ width: `${FOLDED * 100}%`, height: 64 }} />
      {sheet("fade z-2", <rect x="4" y="4" width="112" height="76" rx="6" fill="var(--color-butter)" />)}
      {sheet("heart z-4", <g stroke="none"><Heart /></g>)}
    </span>
  );
}

// 대화창 맨 위의 차단하기와 대화방 나가기. 버튼은 그대로 있고, 묻는 칸은 마지막에 누른 것 하나만 열린다. 같은 버튼을 다시 누르면 닫힌다.
function RoomMenu({ user, id }: { user: Person; id: string }) {
  const router = useRouter();
  const [ask, setAsk] = useState<"block" | "leave" | null>(null);
  const dismiss = useBackClose(!!ask, () => setAsk(null));
  const press = (a: "block" | "leave") => () => { if (ask === a) dismiss(); else setAsk(a); };
  const done = () => { router.push("/letters"); setAsk(null); }; // 다른 화면으로 가므로 남긴 기록은 지우지 않는다
  return (
    <>
      <button className="btn plain" aria-expanded={ask === "block"} onClick={press("block")}>차단하기</button>
      <button className="btn plain max-[430px]:max-w-[4.5rem] max-[430px]:px-1 max-[430px]:py-0 max-[430px]:leading-tight" aria-expanded={ask === "leave"} onClick={press("leave")}>대화방 나가기</button>
      {ask === "block" ? <Ask key="block" title={`${user.nick} 님을 차단할까요?`} yes="차단하기" onYes={async () => { await api("POST", "blocks", { userId: user.id }); done(); }} onNo={dismiss} /> : null}
      {ask === "leave" ? <Ask key="leave" title="대화방에서 나갈까요?" yes="나가기" onYes={async () => { await api("POST", `mailbox/${id}/leave`, {}); done(); }} onNo={dismiss} /> : null}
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
    <div role="group" aria-label={title} className="flex w-full flex-col gap-3 rounded-2xl bg-sun p-4">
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
  const { refresh, setStep } = useMe();
  const router = useRouter();
  const from = FROM[useSearchParams().get("from") ?? ""];
  const { data, error, reload } = useApi<Box>(`mailbox/${id}`, 5000);
  const [fresh, setFresh] = useState(true); // 들어와서 새 편지를 아직 다 열지 않았다
  const [opening, setOpening] = useState(false); // 봉투가 그 자리에서 열리는 중
  const seat = useRef<HTMLSpanElement>(null); // 큰 봉투
  const paper = useRef<HTMLElement>(null); // 펼친 편지지
  const lift = useRef({ y: 0, width: 0 }); // 화면에서 큰 봉투의 세로 가운데와 접힌 편지지의 너비
  const [reading, setReading] = useState(0);
  const [finished, setFinished] = useState(false);
  const [last, setLast] = useState(0); // 방금 읽은 편지. 돌아왔을 때 그 자리를 보여준다
  const [writing, setWriting] = useState(false);
  const [sent, setSent] = useState(false);
  const { busy, error: problem, act } = useAction();
  // 위의 '뒤로'와 휴대폰 뒤로 가기는 편지지나 편지 쓰기를 닫고 대화 화면으로 돌아온다.
  const closeLetter = useBackClose(!!reading, () => { stopSound(); setFinished(false); setReading(0); });
  const closeWriting = useBackClose(writing, () => setWriting(false));
  const close = writing ? closeWriting : reading ? closeLetter : null;
  useEffect(() => {
    if (!close && !from) return;
    setStep({ close: close ?? (() => router.push(from!)) });
    return () => setStep(null);
  }, [close, from, router, setStep]);
  useEffect(() => {
    if (!finished) return;
    const t = setTimeout(closeLetter, STAY);
    return () => clearTimeout(t);
  }, [finished, closeLetter]);
  const sealed = data?.letters.filter((l) => l.sealed) ?? [];
  if (data && fresh && !reading && !busy && !sealed.length) setFresh(false);
  const open = (l: Letter) => act(async () => {
    await api("POST", `letters/${l.id}/open`, {});
    await reload();
    refresh();
    setSent(false);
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
  }, [reading, writing, opening, spotId, count, sent, fresh]);
  if (!data || error) return <Loading error={error} reload={reload} />;
  const { user } = data;
  const letters = [...data.letters].reverse(); // 새 편지가 맨 아래에 온다
  const coming = data.letters.find((l) => l.mine)?.arrives; // 방금 보낸 편지가 도착할 때

  if (writing) return (
    <div className="page">
      <h1>{user.nick} 님께 편지 쓰기</h1>
      <Composer dictate letter tidy action="편지 보내기" placeholder="하고 싶은 이야기를 적어 주세요" onSend={async (p) => { await api("POST", `mailbox/${id}/letters`, p); await reload(); setLast(0); closeWriting(); setSent(true); }} />
    </div>
  );

  const letter = letters.find((l) => l.id === reading);
  if (reading) return letter ? (
    // 제목 칸과 버튼 칸이 남는 높이를 똑같이 나눠 편지가 화면 가운데에 온다. 긴 편지는 위에서부터 이어진다.
    <div className="page grow">
      <h1 className="grow basis-0">{user.nick} 님이 보낸 편지</h1>
      <div className="letter">
        <article ref={paper} className="unfold mx-auto flex w-[88%] flex-col gap-4 rounded-lg border-2 border-line bg-white px-4 py-6 shadow-lg">
          <p className="text-[1.28rem] text-soft">{letterDay(letter.at)} {letterTime(letter.at)}</p>
          <p className="paper text-[1.53rem] whitespace-pre-wrap">{letter.text ?? "예전에 남긴 목소리예요."}</p>
        </article>
      </div>
      {/* 안내가 나와도 편지가 밀리지 않게 '뒤로' 줄 아래에 띄운다. */}
      {finished ? <p role="status" className="fixed inset-x-5 top-[calc(max(56px,2.8rem)+1rem)] z-10 mx-auto max-w-[27.5rem] rounded-2xl bg-honey px-4 py-3 font-bold text-umber shadow-lg">다 읽어 드렸어요. {fresh && sealed.length ? "다음 편지를 보여 드릴게요." : "대화 화면으로 돌아갈게요."}</p> : null}
      <div className="after flex grow basis-0 flex-col gap-6">
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(8rem,100%),1fr))] gap-3 [&>button]:px-2">
          <Listen auto={UNFOLD} text={letter.text} voice={letter.voice} label="다시 듣기" onStart={() => setFinished(false)} onEnd={() => setFinished(true)} />
          {letter.voice ? null : <Listen text={letter.text} rate={0.65} label="천천히 듣기" onStart={() => setFinished(false)} onEnd={() => setFinished(true)} />}
        </div>
        <button className="btn main" onClick={closeLetter}>다 봤어요</button>
      </div>
    </div>
  ) : (
    <div className="page">
      <h1>지워진 편지예요</h1>
      <button className="btn line" onClick={closeLetter}>대화 화면으로 돌아가기</button>
    </div>
  );

  if (opening || (fresh && (sealed.length || busy))) return (
    <div className="page grow">
      <h1>{user.nick} 님의 편지가 왔어요</h1>
      <button className={`flex grow flex-col items-center justify-center gap-5 rounded-3xl border-2 border-sun bg-white px-5 py-10 text-[1.3rem] font-extrabold ${opening ? "opening card-fade" : ""}`} disabled={busy || !sealed.length} onClick={() => { wakeVoice(); open(sealed.at(-1)!); }}><Cover seat={seat} />{problem ? "편지를 눌러보세요!" : "편지를 열고 있어요…"}</button>
      <Problem text={problem} />
      {problem ? <button className="btn plain" onClick={() => setFresh(false)}>지난 편지 먼저 보기</button> : null}
    </div>
  );

  return (
    <>
    {/* 맨 위 '뒤로' 줄의 오른쪽에 겹쳐 놓는다. 보이지 않는 첫 칸이 '뒤로' 자리를 비우고, 누르면 열리는 칸은 그 아래에 펼쳐진다. */}
    <div className="pointer-events-none sticky top-0 z-20 -mt-[calc(max(56px,2.8rem)+1rem)] flex flex-wrap items-center justify-end bg-[linear-gradient(transparent_calc(max(56px,2.8rem)+1rem),var(--color-cream)_0)] px-5 py-2 [&>button]:pointer-events-auto [&>button]:bg-cream [&>div]:pointer-events-auto [&>div]:order-last [&>div]:mt-2 [&>div]:max-h-[60dvh] [&>div]:overflow-y-auto [&>div]:shadow-lg">
      <span aria-hidden="true" className="btn line invisible mr-auto"><span className="w-[14px]" />뒤로</span>
      <RoomMenu user={user} id={id} />
    </div>
    {/* 대화창의 글자는 다른 화면보다 3포인트 크다. */}
    <div className="page grow text-[1.2rem]">
      <h1 className="text-[1.7rem]!">{user.nick} 님</h1>
      <p className="text-soft">두 분만 볼 수 있어요. 돈이나 인증번호를 달라고 하면 신고해 주세요.</p>
      {letters.length ? null : <p className="text-soft">아직 편지가 없어요. 첫 편지를 써 보세요.</p>}
      <ol className="flex flex-col gap-6">
        {letters.map((l, i) => {
          const time = <span className="text-center text-[1.15rem] text-soft">{letterTime(l.at)}</span>;
          const side = <div className="flex flex-col items-center [&>button]:text-[1.15rem] [&_svg]:size-[38px]">{l.sealed || (l.mine && l.text) ? null : <Listen speaker text={l.text} voice={l.voice} />}{time}</div>;
          const words = <p className={`rounded-2xl px-4 py-3 whitespace-pre-wrap ${l.mine ? "rounded-tr-sm bg-honey" : "rounded-tl-sm border border-line bg-white"}`}>{l.text ?? "예전에 남긴 목소리"}</p>;
          return (
            <Fragment key={l.id}>
              {i && letterDay(letters[i - 1].at) === letterDay(l.at) ? null : <li className="self-center rounded-full bg-butter px-4 text-[1.15rem] text-umber">{letterDay(l.at)}</li>}
              <li id={`letter-${l.id}`} className={`flex max-w-full flex-col gap-1 ${l.mine ? "items-end" : "items-start"}`}>
                {l.mine ? <span className="sr-only">내가 보낸 편지</span> : <div className="flex items-center gap-2"><span className="size-12 shrink-0 overflow-hidden rounded-[38%] [&_svg]:size-full"><Portrait who={user} photo={null} /></span><b>{user.nick} 님</b></div>}
                {l.sealed ? (
                  <div className="grid grid-cols-[minmax(0,max-content)_auto] items-end gap-2">
                    <button className="flex flex-col items-center gap-2 rounded-2xl rounded-tl-sm border-2 border-sun bg-white px-5 py-4 font-bold" disabled={busy} onClick={() => { wakeVoice(); open(l); }}><Sealed />편지를 눌러보세요!</button>
                    {side}
                  </div>
                ) : (
                  <div className={`grid items-end gap-2 ${l.mine ? "grid-cols-[auto_minmax(0,max-content)]" : "grid-cols-[minmax(0,max-content)_auto]"}`}>{l.mine ? <>{side}{words}</> : <>{words}{side}</>}</div>
                )}
                {l.coming ? <p role="status" className="flex min-h-14 items-center px-2 text-[.95rem] font-bold text-soft">편지가 오는 중···</p> : null}
                {l.arrives ? <p className="px-2 font-bold text-soft">{arriveText(l.arrives)}에 도착해요</p> : null}
                {l.sealed || (l.mine && !l.erasable) ? null : l.mine ? (
                  <Erase id={l.id} nick={user.nick} onDone={() => { setSent(false); reload(); }} />
                ) : <div className="w-full text-[1.15rem]"><Safety who={user} kind="message" target={l.id} label="신고" wide onBlocked={() => router.push("/letters")} /></div>}
              </li>
            </Fragment>
          );
        })}
      </ol>
      {sent ? <p role="status" className="rounded-2xl bg-honey px-4 py-3 font-bold text-umber">{coming ? `${arriveText(coming)}에 ${user.nick} 님께 도착해요.` : `편지가 ${user.nick} 님께 도착했어요.`}</p> : null}
      <Problem text={problem} />
      {data.wait
        ? <p className="card mt-auto font-bold text-umber">답장은 한 번만 보낼 수 있어요. {user.nick} 님의 편지가 오거나 내일이 되면 또 쓸 수 있어요.</p>
        : <button className="btn main mt-auto min-h-16! text-[max(19px,min(1.55rem,8vw))] [&>svg]:size-[34px]" onClick={() => { stopSound(); setSent(false); setWriting(true); }}><Envelope />편지 쓰기</button>}
    </div>
    </>
  );
}
