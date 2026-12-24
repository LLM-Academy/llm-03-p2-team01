"use client";
import Composer from "@/components/composer";
import Gate from "@/components/gate";
import { useMe } from "@/components/shell";
import { api, Confirm, Loading, Name, Problem, Safety, Said, useAction, useApi, type Person, type Voice } from "@/components/ui";

type Entry = { id: number; title: string; author: Person; text: string | null; voice: Voice; claps: number; clapped: boolean; at: number };
type Fest = { id: number; title: string; intro: string; closes_at: number; open: boolean; entries: Entry[]; mine: { id: number; title: string; status: string; note: string | null }[] };
const STATUS: Record<string, string> = { pending: "운영자가 확인하고 있어요", approved: "잔치에 올라갔어요", revise: "조금 고쳐 주세요", closed: "공개가 끝났어요" };
export default function Festival() {
  const { me } = useMe();
  const { data, error, reload } = useApi<Fest>("festival");
  const { busy, error: problem, act } = useAction();
  if (!data) return <Loading error={error} reload={reload} />;
  const until = new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric", timeZone: "Asia/Seoul" }).format(data.closes_at);
  return (
    <>
      <section className="head gap-3!">
        <p className="font-bold text-umber">이달의 노래잔치</p>
        <h1>{data.title}</h1>
        <p>{data.intro}</p>
        <p className="font-semibold">{data.open ? `${until}까지 받아요` : "접수가 끝났어요"}</p>
      </section>
      <div className="page sheet">
        <Problem text={problem} />
        {!me.verified ? <Gate /> : data.open && !me.admin ? (
          <section aria-label="노래 부르기">
            <Composer purpose="festival" audience="내시면 운영자가 확인한 뒤 잔치 동안 회원들이 들어요. 끝나면 비공개로 바뀌어요." action="동의하고 잔치에 내기" onSend={async (p) => { await api("POST", `festivals/${data.id}/entries`, { ...p, agree: true }); await reload(); }} />
          </section>
        ) : null}
        {data.mine.length ? <section><h2>내 출품작</h2>{data.mine.map((e) => <div key={e.id} className="item"><p className="font-bold">{e.title}</p><p>{STATUS[e.status]}</p>{e.note ? <p className="rounded-xl bg-butter p-3">운영자: {e.note}</p> : null}<Confirm label="지우기" ask="이 작품을 지울까요?" yes="지울게요" onYes={async () => { await api("DELETE", `entries/${e.id}`); await reload(); }} /></div>)}</section> : null}
        <section>
          <h2>이웃의 무대</h2>
          {data.entries.map((e) => (
            <article key={e.id} className="item">
              <Name who={e.author} />
              <h3 className="text-[1.2rem] font-extrabold">{e.title}</h3>
              <Said text={e.text} voice={e.voice} />
              {e.author.id === me.id || me.admin ? <p className="font-bold">박수 {e.claps}번</p> : <button className={`btn ${e.clapped ? "bg-honey text-umber" : "line"}`} aria-pressed={e.clapped} disabled={busy || !me.verified} onClick={() => act(async () => { await api("POST", `entries/${e.id}/clap`, { on: !e.clapped }); await reload(); })}>{e.clapped ? "박수 보냈어요" : "박수 보내기"} · {e.claps}</button>}
              {e.author.id === me.id ? null : <Safety who={e.author} kind="entry" target={e.id} onBlocked={reload} />}
            </article>
          ))}
          {data.entries.length ? null : <p className="pt-2 text-soft">곧 첫 무대가 올라와요.</p>}
        </section>
      </div>
    </>
  );
}
