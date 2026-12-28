"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Gate from "@/components/gate";
import Greet from "@/components/greet";
import { useMe } from "@/components/shell";
import { api, Confirm, Envelope, House, Loading, Name, Problem, Safety, useAction, useApi, wakeVoice, type Person } from "@/components/ui";

type Pick = Person & { same: string[] };
type Friends = { on: boolean; requests: { id: number; user: Person; greeting: string }[]; picks: Pick[]; friends: { id: number; user: Person }[]; sent: { id: number; user: Person }[] };

const ASK = "M4 7h20v14H4zM4 8l10 7 10-7";
const PEOPLE = "M10 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM3 24c0-5 3-8 7-8s7 3 7 8M22 9v8M18 13h8";
// 누르면 아래에 목록이 열리는 큰 상자. 새 요청이 있으면 노랗게 눈에 띈다.
function Fold({ id, title, note, alert = false, d, open, onClick }: { id: string; title: string; note: string; alert?: boolean; d: string; open: boolean; onClick: () => void }) {
  return (
    <button className={`flex w-full flex-wrap items-center gap-x-4 gap-y-2 rounded-3xl border-3 px-5 py-6 text-left shadow-[0_2px_10px_rgb(84_80_69/.08)] active:bg-butter ${alert ? "border-sun bg-butter" : "border-line bg-white"}`} aria-expanded={open} aria-controls={id} onClick={onClick}>
      <span className="grid size-[min(68px,16vw)] shrink-0 place-items-center rounded-full bg-sun text-ink"><svg width="56%" height="56%" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={d} /></svg></span>
      <span className="min-w-0 grow">
        <span className="block text-[max(19px,min(1.4rem,7.5vw))] leading-tight font-extrabold text-umber">{title}</span>
        <span className={`mt-1 block text-[max(19px,min(1rem,6vw))] leading-snug ${alert ? "font-bold text-coral" : "text-soft"}`}>{note}</span>
      </span>
      <span className="shrink-0 text-[max(19px,min(1rem,6vw))] font-bold underline underline-offset-4">{open ? "접기" : "펼치기"}</span>
    </button>
  );
}

// 차단한 이웃. 오른쪽 위의 글자를 누르면 열린다.
function Blocked({ onFree }: { onFree: () => Promise<unknown> }) {
  const { data, error, reload } = useApi<Person[]>("blocks");
  const { busy, error: problem, act } = useAction();
  return (
    <>
      <h2>차단한 이웃</h2>
      {data?.length ? data.map((p) => <div key={p.id} className="item"><Name who={p} /><button className="btn line" disabled={busy} onClick={() => act(async () => { await api("DELETE", `blocks/${p.id}`); await reload(); await onFree(); })}>차단 풀기</button></div>) : data ? <p className="pt-2 text-soft">차단한 이웃이 없어요.</p> : null}
      <Problem text={problem || error} />
    </>
  );
}

export default function FriendsPage() {
  const { me, refresh } = useMe();
  const router = useRouter();
  const { data, error, reload } = useApi<Friends>("friends", 5000);
  const [greet, setGreet] = useState(0);
  const [open, setOpen] = useState(false);
  const [made, setMade] = useState(""); // 방금 친구가 된 이웃
  const [picking, setPicking] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const { busy, error: problem, act } = useAction();
  if (!data) return <Loading error={error} reload={reload} />;
  const hide = (id: number) => act(async () => { await api("POST", `picks/${id}`, { action: "hide" }); await reload(); });
  const answer = (id: number, nick: string, action: string) => act(async () => { await api("PATCH", `connections/${id}`, { action }); setMade(action === "accept" ? nick : ""); refresh(); await reload(); });
  return (
    <div className="page">
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <h1>친구</h1>
        {me.admin ? null : <button className="btn plain ml-auto" aria-expanded={blocked} aria-controls="blocked" onClick={() => setBlocked(!blocked)}>{blocked ? "차단한 이웃 접기" : "차단한 이웃"}</button>}
      </div>
      <section id="blocked" aria-label="차단한 이웃" hidden={!blocked}>{blocked ? <Blocked onFree={reload} /> : null}</section>
      <Fold id="finder" title="친구 요청" note={data.requests.length ? `받은 요청 ${data.requests.length}개` : "새 요청 없음"} alert={!!data.requests.length} d={ASK} open={open} onClick={() => setOpen(!open)} />
      {made ? <p role="status" className="rounded-2xl bg-honey px-4 py-3 font-bold text-umber">{made} 님과 친구가 됐어요. 이제 편지를 쓸 수 있어요.</p> : null}
      <div id="finder" hidden={!open}>
      <div className="flex flex-col gap-4">
      <h2>받은 요청</h2>
      {data.requests.length ? null : <p className="text-soft">지금은 받은 요청이 없어요.</p>}
      {data.requests.map((r) => (
        <article key={r.id} className="card">
          <h3 className="text-[1.1rem] font-extrabold">{r.user.nick} 님이 친구가 되고 싶어 해요</h3>
          <p>“{r.greeting}”</p>
          <button className="btn main" disabled={busy} onClick={() => (me.verified ? answer(r.id, r.user.nick, "accept") : router.push("/verify?back=/friends"))}>친구 할래요</button>
          <button className="btn line" disabled={busy} onClick={() => answer(r.id, r.user.nick, "reject")}>다음에요</button>
        </article>
      ))}
      {data.sent.length ? <section><h2>보낸 요청</h2>{data.sent.map((c) => <div key={c.id} className="item"><Name who={c.user} /></div>)}</section> : null}
      </div>
      </div>
      <Problem text={problem} />
      {me.admin ? null : (
        <>
          <Fold id="picks" title="추천 친구" note={data.picks.length ? `오늘 ${data.picks.length}명` : !me.verified ? "본인 확인이 필요해요" : data.on ? "오늘은 없어요" : "꺼져 있어요"} d={PEOPLE} open={picking} onClick={() => setPicking(!picking)} />
          <section id="picks" aria-label="추천 친구" hidden={!picking}>
          {!me.verified ? <Gate /> : data.picks.length ? data.picks.map((p) => greet === p.id ? (
            <div key={p.id} className="flex flex-col gap-2 py-3">
              <Greet who={p} onCancel={() => setGreet(0)} onDone={() => { setGreet(0); reload(); }} />
              <Safety who={p} onBlocked={() => { setGreet(0); reload(); }} />
            </div>
          ) : (
            <article key={p.id} className="item gap-2!">
              <div className="flex items-center gap-4"><span className="relative shrink-0 rounded-full border-4 border-sun p-1"><House who={p} size={64} /><span className="absolute -right-2 -bottom-2 min-w-8 rounded-full border-2 border-white bg-coral px-1.5 text-center text-[.95rem] leading-snug font-bold text-white" aria-hidden="true">{p.same.length}</span></span><div className="min-w-0"><p className="font-extrabold">{p.nick} 님</p><p className="leading-snug"><span className="block text-soft">나와 같은 점 {p.same.length}개</span>{p.same.join(", ")}</p></div></div>
              <div className="flex flex-wrap gap-2"><button className="btn main flex-1" onClick={() => setGreet(p.id)}>친구 요청하기</button><button className="btn plain" disabled={busy} aria-label={`${p.nick} 님 숨기기`} onClick={() => hide(p.id)}>숨기기</button></div>
            </article>
          )) : <p className="pt-2 text-soft">{data.on ? "오늘은 추천할 친구가 더 없어요. 내일 다시 들러 주세요." : "이웃 소개가 꺼져 있어요. 설정에서 켤 수 있어요."}</p>}
          </section>
        </>
      )}
      <section>
        <h2 className="text-[1.5rem]!">내 친구</h2>
        {data.friends.length ? data.friends.map((c) => (
          <div key={c.id} className="item">
            <Name who={c.user} />
            <div className="flex flex-wrap gap-2 [&>.btn]:px-3 max-[400px]:[&>.btn]:px-2 max-[400px]:[&>.btn]:text-[max(19px,.95rem)] [&>button]:border-2 [&>button]:border-line [&>button]:no-underline">
              <Link className="btn line grow" href={`/letters/${c.id}`} onClick={wakeVoice}><Envelope />편지함 열기</Link>
              <Confirm label="친구 끊기" ask={`${c.user.nick} 님과 더는 편지를 주고받을 수 없고, 두 분의 대화방도 사라져요. 끊을까요?`} yes="끊을게요" onYes={async () => { await api("PATCH", `connections/${c.id}`, { action: "remove" }); if (made === c.user.nick) setMade(""); refresh(); await reload(); }} leaves />
            </div>
          </div>
        )) : <p className="pt-2 text-soft">서로 인사를 나누면 여기에 친구가 생겨요.</p>}
      </section>
    </div>
  );
}
