"use client";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Composer from "@/components/composer";
import { OpenNote, useMe } from "@/components/shell";
import { api, Confirm, Envelope, letterDate, Listen, Loading, Name, Problem, readAloud, Safety, stopSound, useAction, useApi, useBackClose, type Person, type Voice } from "@/components/ui";

type Letter = { id: number; mine: boolean; sealed: boolean; text: string | null; voice: Voice; at: number };
type Box = { user: Person; letters: Letter[] };

// 편지함 → 편지 읽기 → 답장 쓰기를 한 화면에 하나씩만 보여준다.
export default function Letters() {
  const { id } = useParams<{ id: string }>();
  const { refresh, setStep } = useMe();
  const router = useRouter();
  const { data, error, reload } = useApi<Box>(`mailbox/${id}`, 5000);
  const [reading, setReading] = useState<{ id: number; aloud: boolean }>();
  const [writing, setWriting] = useState(false);
  const [sent, setSent] = useState(false);
  const { busy, error: problem, act } = useAction();
  // 위의 '뒤로'와 휴대폰 뒤로 가기는 편지 쓰기 → 편지 읽기 → 편지함 순서로 한 단계씩 닫는다.
  const closeLetter = useBackClose(!!reading, () => { stopSound(); setSent(false); setReading(undefined); });
  const closeWriting = useBackClose(writing, () => setWriting(false));
  const close = writing ? closeWriting : reading ? closeLetter : null;
  useEffect(() => {
    if (!close) return;
    setStep({ close });
    return () => setStep(null);
  }, [close, setStep]);
  const readingId = reading?.id;
  useEffect(() => { scrollTo(0, 0); }, [readingId, writing]);
  if (!data || error) return <Loading error={error} reload={reload} />;
  const { user, letters } = data;
  const write = () => { stopSound(); setSent(false); setReading((r) => r && { ...r, aloud: false }); setWriting(true); };
  const open = (l: Letter, aloud: boolean) => {
    // 아이폰은 누를 때 소리를 한 번 열어 두어야 편지를 연 뒤에 읽을 수 있다.
    if (aloud) { readAloud(" "); stopSound(); }
    act(async () => {
      if (l.sealed) { await api("POST", `letters/${l.id}/open`, {}); await reload(); refresh(); }
      setSent(false);
      setReading({ id: l.id, aloud });
    });
  };
  const arrived = sent ? <p role="status" className="rounded-2xl bg-honey px-4 py-3 font-bold text-umber">편지가 {user.nick} 님께 도착했어요.</p> : null;

  if (writing) return (
    <div className="page">
      <h1>{user.nick} 님께 편지 쓰기</h1>
      <OpenNote />
      <Composer dictate letter audience={`${user.nick} 님만 읽을 수 있어요.`} action="편지 보내기" placeholder="하고 싶은 이야기를 적어 주세요" onSend={async (p) => { await api("POST", `mailbox/${id}/letters`, p); await reload(); closeWriting(); setSent(true); }} />
    </div>
  );

  const letter = letters.find((l) => l.id === reading?.id);
  if (reading && !letter) return (
    <div className="page">
      <h1>지워진 편지예요</h1>
      <button className="btn line" onClick={closeLetter}>편지함으로 돌아가기</button>
    </div>
  );
  if (letter) return (
    <div className="page">
      {arrived}
      <h1>{letter.mine ? "내가 보낸 편지" : "받은 편지"}</h1>
      <article className="card">
        <p className="font-bold text-bark">{letter.mine ? `${user.nick} 님께` : `${user.nick} 님이 보낸 편지`}<span className="block font-normal text-soft">{letterDate(letter.at)}</span></p>
        {letter.text ? <p className="border-y-2 border-line py-4 text-[1.2rem] leading-loose whitespace-pre-wrap">{letter.text}</p> : null}
        <div className="flex flex-wrap gap-3">
          <Listen key={letter.id} auto={reading?.aloud} text={letter.text} voice={letter.voice} label={letter.voice ? "목소리 듣기" : "편지 읽어주기"} />
          {letter.voice ? null : <Listen text={letter.text} rate={0.65} label="천천히 읽어주기" />}
        </div>
      </article>
      {letter.mine ? null : <button className="btn main" onClick={write}><Envelope />답장 쓰기</button>}
      <button className="btn line" onClick={closeLetter}>편지함으로 돌아가기</button>
      {letter.mine
        ? <Confirm label="이 편지 지우기" ask={`${user.nick} 님의 편지함에서도 사라져요. 지울까요?`} yes="지울게요" onYes={async () => { await api("DELETE", `letters/${letter.id}`); reload(); }} />
        : <Safety who={user} kind="message" target={letter.id} onBlocked={() => router.push("/letters")} />}
    </div>
  );

  return (
    <div className="page">
      <h1>{user.nick} 님과의 편지함</h1>
      <p className="text-soft">두 분만 볼 수 있어요. 돈이나 인증번호를 달라고 하면 신고해 주세요.</p>
      {arrived}
      <button className="btn main" onClick={write}><Envelope />편지 쓰기</button>
      <Problem text={problem} />
      <section>
        <h2>주고받은 편지</h2>
        {letters.map((l) => (
          <article key={l.id} className={`item ${l.sealed ? "border-2 border-sun" : ""}`}>
            {l.sealed ? <span className="self-start rounded-full bg-coral px-3 py-0.5 text-[.95rem] font-bold text-white">새 편지</span> : null}
            {l.mine ? <p className="font-bold">내가 보낸 편지<span className="block text-[.95rem] font-normal text-soft">{letterDate(l.at)}</span></p> : <Name who={user} at={l.at} />}
            {l.sealed ? (
              <>
                <button className="btn main" disabled={busy} onClick={() => open(l, true)}>열어서 듣기</button>
                <button className="btn line" disabled={busy} onClick={() => open(l, false)}>소리 없이 읽기</button>
              </>
            ) : (
              <>
                <p className="line-clamp-2">{l.text ?? "예전에 남긴 목소리"}</p>
                <button className="btn line" disabled={busy} onClick={() => open(l, false)}>편지 보기</button>
              </>
            )}
          </article>
        ))}
        {letters.length ? null : <p className="pt-2 text-soft">아직 편지가 없어요. 첫 편지를 써 보세요.</p>}
      </section>
      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
        <Safety who={user} onBlocked={() => router.push("/letters")} />
        <Confirm label="친구 그만두기" ask="더는 서로 편지를 보낼 수 없어요. 그만둘까요?" yes="그만둘게요" onYes={async () => { await api("PATCH", `connections/${id}`, { action: "remove" }); router.push("/friends"); }} leaves />
      </div>
    </div>
  );
}
