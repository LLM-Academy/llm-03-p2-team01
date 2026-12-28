"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useMe } from "@/components/shell";
import { api, Confirm, House, Loading, Name, Problem, useAction, useApi, wakeVoice, type Person } from "@/components/ui";

type Friends = { requests: { id: number; user: Person; greeting: string }[]; friends: { id: number; user: Person }[]; sent: { id: number; user: Person }[] };

const ASK = "M4 7h20v14H4zM4 8l10 7 10-7";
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
  const [open, setOpen] = useState(false);
  const [made, setMade] = useState(""); // 방금 친구가 된 이웃
  const [blocked, setBlocked] = useState(false);
  const { busy, error: problem, act } = useAction();
  if (!data) return <Loading error={error} reload={reload} />;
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
      <section>
        <h2 className="text-[1.5rem]!">내 친구</h2>
        {data.friends.length ? data.friends.map((c) => (
          // 프로필을 누르면 바로 대화방으로 간다. 친구 끊기는 옆에 따로 두고 한 번 더 묻는다.
          <div key={c.id} className="item flex-row! flex-wrap items-center gap-2! border-2 border-line p-3! [&>button]:border-2 [&>button]:border-line [&>button]:px-2 [&>button]:no-underline">
            <Link className="flex min-w-[min(8rem,100%)] flex-1 items-center gap-2 rounded-2xl p-1 active:bg-butter" href={`/letters/${c.id}`} aria-label={`${c.user.nick} 님 편지함 열기`} onClick={wakeVoice}>
              <House who={c.user} size={56} />
              <b className="min-w-0 text-[1.3rem] leading-tight wrap-anywhere">{c.user.nick} 님</b>
            </Link>
            <Confirm label="친구 끊기" ask={`${c.user.nick} 님과 더는 편지를 주고받을 수 없고, 두 분의 대화방도 사라져요. 끊을까요?`} yes="끊을게요" onYes={async () => { await api("PATCH", `connections/${c.id}`, { action: "remove" }); if (made === c.user.nick) setMade(""); refresh(); await reload(); }} leaves />
          </div>
        )) : <p className="pt-2 text-soft">서로 인사를 나누면 여기에 친구가 생겨요.</p>}
      </section>
    </div>
  );
}
