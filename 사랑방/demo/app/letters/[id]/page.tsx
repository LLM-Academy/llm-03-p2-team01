"use client";
import { useParams, useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import Composer from "@/components/composer";
import { useMe } from "@/components/shell";
import { api, Confirm, Envelope, House, letterDay, letterTime, Listen, Loading, Problem, Safety, stopSound, useAction, useApi, useBackClose, wakeVoice, type Person, type Voice } from "@/components/ui";

type Letter = { id: number; mine: boolean; sealed: boolean; text: string | null; voice: Voice; at: number };
type Box = { user: Person; wait: boolean; letters: Letter[] };
const PEEK = 700; // 봉투를 잠깐 보여준 뒤 저절로 연다
const UNFOLD = 1300; // 편지지가 다 펼쳐진 뒤에 읽기 시작한다
const STAY = 2500; // 다 읽은 뒤 대화 화면으로 돌아가기까지

const Heart = () => <path d="M60 58c-9-6-13-10-13-15a7 7 0 0 1 13-4 7 7 0 0 1 13 4c0 5-4 9-13 15z" fill="var(--color-coral)" />;
// 대화창에 도착하는 닫힌 봉투
const Sealed = ({ width = 132 }: { width?: number }) => (
  <svg width={width} height={width * 0.7} className="max-w-full" viewBox="0 0 120 84" aria-hidden="true" stroke="var(--color-wheat)" strokeWidth="3" strokeLinejoin="round">
    <rect x="4" y="4" width="112" height="76" rx="6" fill="var(--color-butter)" /><path d="M5 8l55 40L115 8" fill="var(--color-honey)" /><g stroke="none"><Heart /></g>
  </svg>
);
// 뚜껑이 열린 봉투. 아래로 편지지가 이어진다.
const Opened = () => (
  <svg width="180" height="150" viewBox="0 0 120 100" aria-hidden="true" stroke="var(--color-wheat)" strokeWidth="3" strokeLinejoin="round" className="mx-auto">
    <path className="flap" d="M6 36 60 3l54 33z" fill="var(--color-honey)" /><rect x="4" y="36" width="112" height="62" rx="4" fill="var(--color-butter)" />
  </svg>
);

// 새 편지가 있는 대화에 들어오면 편지가 저절로 펼쳐져 읽어 준 뒤 대화창에 글로 남는다. 여러 통이면 먼저 온 것부터 이어서 연다.
// 새 편지가 없으면 바로 대화창이 열린다. 대화창을 보는 중에 온 편지는 말풍선 자리에 봉투로 오고, 눌러야 열린다.
export default function Letters() {
  const { id } = useParams<{ id: string }>();
  const { refresh, setStep } = useMe();
  const router = useRouter();
  const { data, error, reload } = useApi<Box>(`mailbox/${id}`, 5000);
  const [fresh, setFresh] = useState(true); // 들어와서 새 편지를 아직 다 열지 않았다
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
    if (!close) return;
    setStep({ close });
    return () => setStep(null);
  }, [close, setStep]);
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
    setReading(l.id);
  });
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
      if (reading || writing) scrollTo(0, 0);
      else if (spot) spot.scrollIntoView({ block: "center" });
      else scrollTo(0, document.body.scrollHeight);
    }, 60);
    return () => clearTimeout(t);
  }, [reading, writing, spotId, count, sent, fresh]);
  if (!data || error) return <Loading error={error} reload={reload} />;
  const { user } = data;
  const letters = [...data.letters].reverse(); // 새 편지가 맨 아래에 온다

  if (writing) return (
    <div className="page">
      <h1>{user.nick} 님께 편지 쓰기</h1>
      <Composer dictate letter tidy audience={`${user.nick} 님만 읽을 수 있어요.`} action="편지 보내기" placeholder="하고 싶은 이야기를 적어 주세요" onSend={async (p) => { await api("POST", `mailbox/${id}/letters`, p); await reload(); setLast(0); closeWriting(); setSent(true); }} />
    </div>
  );

  const letter = letters.find((l) => l.id === reading);
  if (reading) return letter ? (
    <div className="page">
      <h1>{user.nick} 님이 보낸 편지</h1>
      <div>
        <Opened />
        <article className="unfold relative -mt-14 flex flex-col gap-4 rounded-lg border-2 border-line bg-white px-6 py-6 shadow-lg">
          <p className="text-[.95rem] text-soft">{letterDay(letter.at)} {letterTime(letter.at)}</p>
          <p className="paper text-[1.2rem] whitespace-pre-wrap">{letter.text ?? "예전에 남긴 목소리예요."}</p>
        </article>
      </div>
      {finished ? <p role="status" className="rounded-2xl bg-honey px-4 py-3 font-bold text-umber">다 읽어 드렸어요. {fresh && sealed.length ? "다음 편지를 보여 드릴게요." : "대화 화면으로 돌아갈게요."}</p> : null}
      <div className="flex flex-wrap gap-3">
        <Listen auto={UNFOLD} text={letter.text} voice={letter.voice} label="다시 듣기" onStart={() => setFinished(false)} onEnd={() => setFinished(true)} />
        {letter.voice ? null : <Listen text={letter.text} rate={0.65} label="천천히 듣기" onStart={() => setFinished(false)} onEnd={() => setFinished(true)} />}
      </div>
      <button className="btn main" onClick={closeLetter}>다 봤어요</button>
    </div>
  ) : (
    <div className="page">
      <h1>지워진 편지예요</h1>
      <button className="btn line" onClick={closeLetter}>대화 화면으로 돌아가기</button>
    </div>
  );

  if (fresh && (sealed.length || busy)) return (
    <div className="page grow">
      <h1>{user.nick} 님의 편지가 왔어요</h1>
      <button className="flex grow flex-col items-center justify-center gap-5 rounded-3xl border-2 border-sun bg-white px-5 py-10 text-[1.3rem] font-extrabold" disabled={busy || !sealed.length} onClick={() => { wakeVoice(); open(sealed.at(-1)!); }}><Sealed width={250} />{problem ? "편지를 눌러보세요!" : "편지를 열고 있어요…"}</button>
      <Problem text={problem} />
      {problem ? <button className="btn plain" onClick={() => setFresh(false)}>지난 편지 먼저 보기</button> : null}
    </div>
  );

  return (
    <>
    {/* 맨 위 '뒤로' 줄의 오른쪽에 겹쳐 놓는다. 보이지 않는 첫 칸이 '뒤로' 자리를 비우고, 누르면 열리는 칸은 그 아래에 펼쳐진다. */}
    <div className="pointer-events-none sticky top-0 z-20 -mt-[calc(max(56px,2.8rem)+1rem)] flex flex-wrap items-center justify-end bg-[linear-gradient(transparent_calc(max(56px,2.8rem)+1rem),var(--color-cream)_0)] px-5 py-2 [&>button]:pointer-events-auto [&>button]:bg-cream max-[430px]:[&>button:last-child]:max-w-[4.5rem] max-[430px]:[&>button:last-child]:px-1 max-[430px]:[&>button:last-child]:py-0 max-[430px]:[&>button:last-child]:leading-tight [&>div]:pointer-events-auto [&>div]:order-last [&>div]:mt-2 [&>div]:max-h-[60dvh] [&>div]:overflow-y-auto [&>div]:shadow-lg">
      <span aria-hidden="true" className="btn line invisible mr-auto"><span className="w-[14px]" />뒤로</span>
      <Safety who={user} onBlocked={() => router.push("/letters")} />
      <Confirm label="친구 그만두기" ask="더는 서로 편지를 보낼 수 없어요. 그만둘까요?" yes="그만둘게요" onYes={async () => { await api("PATCH", `connections/${id}`, { action: "remove" }); router.push("/friends"); }} leaves />
    </div>
    <div className="page grow">
      <h1>{user.nick} 님</h1>
      <p className="text-soft">두 분만 볼 수 있어요. 돈이나 인증번호를 달라고 하면 신고해 주세요.</p>
      {letters.length ? null : <p className="text-soft">아직 편지가 없어요. 첫 편지를 써 보세요.</p>}
      <ol className="flex flex-col gap-6">
        {letters.map((l, i) => {
          const time = <span className="text-center text-[.95rem] text-soft">{letterTime(l.at)}</span>;
          const side = <div className="flex flex-col items-center">{l.sealed ? null : <Listen speaker text={l.text} voice={l.voice} />}{time}</div>;
          const words = <p className={`rounded-2xl px-4 py-3 whitespace-pre-wrap ${l.mine ? "rounded-tr-sm bg-honey" : "rounded-tl-sm border border-line bg-white"}`}>{l.text ?? "예전에 남긴 목소리"}</p>;
          return (
            <Fragment key={l.id}>
              {i && letterDay(letters[i - 1].at) === letterDay(l.at) ? null : <li className="self-center rounded-full bg-butter px-4 text-[.95rem] text-umber">{letterDay(l.at)}</li>}
              <li id={`letter-${l.id}`} className={`flex max-w-full flex-col gap-1 ${l.mine ? "items-end" : "items-start"}`}>
                {l.mine ? <span className="sr-only">내가 보낸 편지</span> : <div className="flex items-center gap-2"><House who={user} size={48} /><b>{user.nick} 님</b></div>}
                {l.sealed ? (
                  <div className="grid grid-cols-[minmax(0,max-content)_auto] items-end gap-2">
                    <button className="flex flex-col items-center gap-2 rounded-2xl rounded-tl-sm border-2 border-sun bg-white px-5 py-4 font-bold" disabled={busy} onClick={() => { wakeVoice(); open(l); }}><Sealed />편지를 눌러보세요!</button>
                    {side}
                  </div>
                ) : (
                  <div className={`grid items-end gap-2 ${l.mine ? "grid-cols-[auto_minmax(0,max-content)]" : "grid-cols-[minmax(0,max-content)_auto]"}`}>{l.mine ? <>{side}{words}</> : <>{words}{side}</>}</div>
                )}
                {l.sealed ? null : (
                  <details className={`max-w-full text-[.95rem] text-soft ${l.mine ? "text-right" : ""}`}>
                    <summary className="inline-flex min-h-12 cursor-pointer items-center px-2 underline underline-offset-4">더 보기</summary>
                    {l.mine
                      ? <Confirm label="이 편지 지우기" ask={`${user.nick} 님에게서도 사라져요. 지울까요?`} yes="지울게요" onYes={async () => { await api("DELETE", `letters/${l.id}`); reload(); }} />
                      : <Safety who={user} kind="message" target={l.id} onBlocked={() => router.push("/letters")} />}
                  </details>
                )}
              </li>
            </Fragment>
          );
        })}
      </ol>
      {sent ? <p role="status" className="rounded-2xl bg-honey px-4 py-3 font-bold text-umber">편지가 {user.nick} 님께 도착했어요.</p> : null}
      <Problem text={problem} />
      {data.wait
        ? <p className="card mt-auto font-bold text-umber">답장은 한 번만 보낼 수 있어요. {user.nick} 님의 편지가 오거나 내일이 되면 또 쓸 수 있어요.</p>
        : <button className="btn main mt-auto min-h-16! text-[max(19px,min(1.35rem,7.4vw))] [&>svg]:size-[34px]" onClick={() => { stopSound(); setSent(false); setWriting(true); }}><Envelope />편지 쓰기</button>}
    </div>
    </>
  );
}
