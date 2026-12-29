"use client";
import Link from "next/link";
import { useState } from "react";
import Composer from "./composer";
import { useBack } from "./shell";
import { api, Envelope, Problem, useAction, wakeVoice, type Person, type Tie } from "./ui";

// 친구 요청에 담을 인사. 말로 쓰거나 직접 쓴다. 글로 바꾸기만 하고 AI에는 보내지 않는다.
// ideas: 골라서 보낼 수 있는 추천 인사(새 이웃 만나기). 골라도 바로 보내지 않고 한 번 더 보여준다. 직접 쓰기 시작하면 접어서 쓰던 글이 사라지지 않게 한다.
export default function Greet({ who, ideas = [], onDone, onCancel }: { who: Person; ideas?: string[]; onDone: () => void; onCancel: () => void }) {
  const [picked, setPicked] = useState("");
  const [own, setOwn] = useState(false);
  const { busy, error, act } = useAction();
  // 인사말 칸이 떠 있는 동안 '뒤로'나 휴대폰 뒤로 가기를 누르면 칸만 닫는다.
  const dismiss = useBack(true, onCancel);
  const send = async (greeting: string) => { await api("POST", "connections", { userId: who.id, greeting }); dismiss(); onDone(); };
  if (picked) return (
    <div className="flex flex-col gap-4 rounded-3xl bg-butter p-5">
      <h2>{who.nick} 님께 이렇게 보낼까요?</h2>
      <p className="rounded-2xl bg-white p-4 text-[1.15rem] leading-snug font-bold">{picked}</p>
      <Problem text={error} />
      <button className="btn main" disabled={busy} onClick={() => act(() => send(picked))}>{busy ? "보내고 있어요…" : "친구 요청 보내기"}</button>
      <button className="btn line" disabled={busy} onClick={() => setPicked("")}>다른 인사 고르기</button>
    </div>
  );
  return (
    <div className="flex flex-col gap-4 rounded-3xl bg-butter p-5">
      <h2>{who.nick} 님께 보낼 인사</h2>
      {ideas.length && !own ? (
        <>
          <p>마음에 드는 인사를 눌러 주세요.</p>
          <ul className="flex flex-col gap-3">{ideas.map((t) => <li key={t}><button className="btn line w-full justify-start! text-left! leading-snug" onClick={() => setPicked(t)}>{t}</button></li>)}</ul>
          <p className="font-bold text-umber">직접 말하거나 쓰셔도 돼요.</p>
        </>
      ) : null}
      <div onClickCapture={() => setOwn(true)}>
        <Composer dictate brief record={false} limit={200} audience={`${who.nick} 님만 볼 수 있어요.`} action="친구 요청 보내기" onSend={(p) => send(p.text)} />
      </div>
      <button className="btn plain" onClick={dismiss}>그만두기</button>
    </div>
  );
}

// 글을 보고 글쓴이에게 친구 요청을 보낸다. 지금 관계에 따라 다른 버튼을 보여준다.
export function Befriend({ who, tie, onDone }: { who: Person; tie: Tie; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  if (tie.state === "off") return null;
  if (tie.state === "sent") return <p className="px-1 font-bold text-bark">{who.nick} 님께 친구 요청을 보냈어요.</p>;
  if (tie.state === "received") return <Link className="btn line" href="/friends">친구 요청이 와 있어요</Link>;
  if (tie.state === "friend") return <Link className="btn line" href={`/letters/${tie.box}`} onClick={wakeVoice}><Envelope />편지함 열기</Link>;
  if (open) return <Greet who={who} onCancel={() => setOpen(false)} onDone={() => { setOpen(false); onDone(); }} />;
  return <button className="btn line" onClick={() => setOpen(true)}>친구 요청하기</button>;
}
