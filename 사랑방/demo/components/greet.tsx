"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, Problem, useAction, useBackClose, type Person, type Tie } from "./ui";

export default function Greet({ who, onDone, onCancel }: { who: Person; onDone: () => void; onCancel: () => void }) {
  const { data } = useGreeting(who.id);
  const [text, setText] = useState("");
  const [known, setKnown] = useState("");
  const { busy, error, act } = useAction();
  // 인사말 칸이 떠 있는 동안 뒤로 가기를 누르면 칸만 닫는다.
  const dismiss = useBackClose(true, onCancel);
  return (
    <div className="flex flex-col gap-4 rounded-3xl bg-butter p-5">
      <h2>{who.nick} 님께 첫 인사</h2>
      {data?.length ? (
        <div className="flex flex-col gap-3">
          <p className="font-semibold text-soft">예시 추천이에요. 누르면 아래에 들어가고, 고쳐 쓸 수 있어요.</p>
          {data.map((t) => <button key={t} className="btn line justify-start! text-left!" onClick={() => setText(t)}>{t}</button>)}
        </div>
      ) : null}
      <label className="flex flex-col gap-2 font-bold">보낼 인사<textarea id={`greeting-${who.id}`} className="field font-normal" rows={3} maxLength={200} value={text} onChange={(e) => setText(e.target.value)} /></label>
      <fieldset className="flex flex-wrap gap-2">
        <legend className="mb-2 font-bold">전부터 아는 분이세요? <span className="font-normal text-soft">(고르지 않아도 돼요)</span></legend>
        {[["new", "처음이에요"], ["known", "아는 분이에요"]].map(([v, l]) => <button key={v} className="chip" aria-pressed={known === v} onClick={() => setKnown(known === v ? "" : v)}>{l}</button>)}
      </fieldset>
      <Problem text={error} />
      <button className="btn main" disabled={busy || !text.trim()} onClick={() => act(async () => { await api("POST", "connections", { userId: who.id, greeting: text, known }); dismiss(); onDone(); })}>친구 요청 보내기</button>
      <button className="btn plain" onClick={dismiss}>그만두기</button>
    </div>
  );
}
function useGreeting(userId: number) {
  const [data, setData] = useState<string[]>();
  useEffect(() => {
    api<{ texts: string[] }>("POST", "ai/greetings", { userId }).then((r) => setData(r.texts), () => setData([]));
  }, [userId]);
  return { data };
}

// 글을 보고 글쓴이에게 친구 요청을 보낸다. 지금 관계에 따라 다른 버튼을 보여준다.
export function Befriend({ who, tie, onDone }: { who: Person; tie: Tie; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  if (tie.state === "off") return null;
  if (tie.state === "sent") return <p className="px-1 font-bold text-bark">{who.nick} 님께 친구 요청을 보냈어요.</p>;
  if (tie.state === "received") return <Link className="btn line" href="/friends">친구 요청이 와 있어요</Link>;
  if (tie.state === "friend") return <Link className="btn line" href={`/chats/${tie.chat}`}>친구와 이야기하기</Link>;
  if (open) return <Greet who={who} onCancel={() => setOpen(false)} onDone={() => { setOpen(false); onDone(); }} />;
  return <button className="btn line" onClick={() => setOpen(true)}>친구 요청하기</button>;
}
