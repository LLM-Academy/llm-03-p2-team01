"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useMe } from "@/components/shell";
import { api, House, Loading, Name, Problem, Safety, useAction, useApi, type Person } from "@/components/ui";

type Pick = Person & { interests: string[]; reasons: string[] };
type Friends = { on: boolean; picks: Pick[]; friends: { id: number; user: Person }[]; sent: { id: number; user: Person }[] };

function Greet({ who, onDone, onCancel }: { who: Pick; onDone: () => void; onCancel: () => void }) {
  const { data } = useGreeting(who.id);
  const [text, setText] = useState("");
  const [known, setKnown] = useState("");
  const { busy, error, act } = useAction();
  return (
    <div className="flex flex-col gap-4 rounded-3xl bg-foam p-5">
      <h2>{who.nick} 님께 첫 인사</h2>
      {data?.length ? (
        <div className="flex flex-col gap-3">
          <p className="font-semibold text-soft">예시 추천이에요. 누르면 아래에 들어가고, 고쳐 쓸 수 있어요.</p>
          {data.map((t) => <button key={t} className="btn line justify-start! text-left!" onClick={() => setText(t)}>{t}</button>)}
        </div>
      ) : null}
      <label className="flex flex-col gap-2 font-bold">보낼 인사<textarea id="greeting" className="field font-normal" rows={3} maxLength={200} value={text} onChange={(e) => setText(e.target.value)} /></label>
      <fieldset className="flex flex-wrap gap-2">
        <legend className="mb-2 font-bold">전부터 아는 분이세요? <span className="font-normal text-soft">(고르지 않아도 돼요)</span></legend>
        {[["new", "처음이에요"], ["known", "아는 분이에요"]].map(([v, l]) => <button key={v} className="chip" aria-pressed={known === v} onClick={() => setKnown(known === v ? "" : v)}>{l}</button>)}
      </fieldset>
      <Problem text={error} />
      <button className="btn main" disabled={busy || !text.trim()} onClick={() => act(async () => { await api("POST", "connections", { userId: who.id, greeting: text, known }); onDone(); })}>인사 보내기</button>
      <button className="btn plain" onClick={onCancel}>그만두기</button>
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

export default function FriendsPage() {
  const { me } = useMe();
  const { data, error, reload } = useApi<Friends>("friends");
  const [greet, setGreet] = useState(0);
  const { busy, error: problem, act } = useAction();
  if (!data) return <Loading error={error} reload={reload} />;
  const who = data.picks[0];
  const skip = (action: string) => act(async () => { await api("POST", `picks/${who.id}`, { action }); await reload(); });
  return (
    <div className="page">
      <h1>친구 찾기</h1>
      {who ? (
        greet === who.id ? <Greet key={who.id} who={who} onCancel={() => setGreet(0)} onDone={() => { setGreet(0); reload(); }} /> : (
          <article className="flex flex-col gap-4 rounded-3xl border-2 border-sea p-5">
            <div className="flex items-center gap-4"><House who={who} size={92} /><div><p className="text-[1.5rem] font-extrabold">{who.nick} 님</p><p className="text-soft">{who.interests.join(", ")}</p></div></div>
            <ul className="flex flex-col gap-2">{who.reasons.map((r) => <li key={r} className="rounded-xl bg-foam px-4 py-3 font-semibold">{r}</li>)}</ul>
            <button className="btn main" onClick={() => setGreet(who.id)}>인사하고 싶어요</button>
            <button className="btn line" disabled={busy} onClick={() => skip("later")}>다음에 볼게요</button>
            <div className="flex flex-wrap justify-between"><button className="btn plain" disabled={busy} onClick={() => skip("hide")}>숨기기</button><Safety who={who} onBlocked={reload} /></div>
            <Problem text={problem} />
          </article>
        )
      ) : <p>{me.admin ? "운영자 계정에는 이웃을 소개하지 않아요." : data.on ? "오늘 소개할 이웃을 모두 보셨어요. 내일 다시 들러 주세요." : "이웃 소개가 꺼져 있어요. 설정에서 켤 수 있어요."}</p>}
      {data.sent.length ? <section><h2>인사를 보낸 이웃</h2>{data.sent.map((c) => <div key={c.id} className="item"><Name who={c.user} /></div>)}</section> : null}
      <section>
        <h2>내 친구</h2>
        {data.friends.length ? data.friends.map((c) => <div key={c.id} className="item"><Name who={c.user} /><Link className="btn line" href={`/chats/${c.id}`}>이야기하기</Link></div>) : <p className="pt-2 text-soft">서로 인사를 나누면 여기에 친구가 생겨요.</p>}
      </section>
    </div>
  );
}
