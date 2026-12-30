"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useState } from "react";
import Portrait from "@/components/portrait";
import { useMe } from "@/components/shell";
import { api, Confirm, Loading, Name, Problem, useAction, useApi, wakeVoice, type Person } from "@/components/ui";

type Friends = { requests: { id: number; user: Person; greeting: string }[]; friends: { id: number; user: Person }[]; sent: { id: number; user: Person }[] };

const ASK = "M4 7h20v14H4zM4 8l10 7 10-7";
// 맨 위에 늘 있는 친구 요청 상자. 받은 요청이 있으면 오른쪽 끝에 개수를 크게 보이고, 누르면 아래에 요청이 열린다. 없으면 누를 것이 없다고 글로만 알린다.
function Requests({ count, open, onClick }: { count: number; open: boolean; onClick: () => void }) {
  const box = "flex w-full flex-wrap items-center gap-x-4 max-[359px]:gap-x-2 gap-y-2 rounded-3xl border-3 px-5 py-6 text-left";
  const body = (
    <>
      <span className={`grid size-[min(68px,16vw)] shrink-0 place-items-center rounded-full text-ink ${count ? "bg-sun" : "bg-butter"}`}><svg width="56%" height="56%" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={ASK} /></svg></span>
      <span className="min-w-0 flex-[1_1_4rem]">
        <span className="block text-[max(19px,min(1.4rem,7.5vw))] leading-tight font-extrabold text-umber">
          친구 요청
        </span>
        <span className={`mt-1 block text-[max(19px,min(1rem,6vw))] leading-snug ${count ? "font-bold underline underline-offset-4" : "text-soft"}`}>{!count ? "받은 요청이 없어요" : open ? "접기" : "펼치기"}</span>
      </span>
      {count ? <span className="ml-auto grid h-[min(56px,14vw)] min-w-[min(56px,14vw)] shrink-0 place-items-center rounded-full bg-coral px-2 text-[max(24px,min(2rem,9vw))] leading-none font-extrabold text-white">{count}<span className="sr-only">개</span></span> : null}
    </>
  );
  if (!count) return <div className={`${box} border-line bg-white`}>{body}</div>;
  return (
    <button className={`${box} border-sun bg-butter shadow-[0_2px_10px_rgb(84_80_69/.08)] active:bg-honey`} aria-expanded={open} aria-controls="finder" onClick={onClick}>
      {body}
    </button>
  );
}

// 차단한 이웃. 맨 아래 가운데의 글자를 누르면 열린다.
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
  const [byName, setByName] = useState(true);
  const [blocked, setBlocked] = useState(false);
  const { busy, error: problem, act } = useAction();
  if (!data) return <Loading error={error} reload={reload} />;
  // 서버는 최근에 친구가 된 순서로 보낸다. 처음에는 별명의 가나다순으로 보여준다.
  const friends = byName ? [...data.friends].sort((a, b) => a.user.nick.localeCompare(b.user.nick, "ko")) : data.friends;
  const answer = (id: number, nick: string, action: string) => act(async () => { await api("PATCH", `connections/${id}`, { action }); setMade(action === "accept" ? nick : ""); if (data.requests.length === 1) setOpen(false); refresh(); await reload(); });
  return (
    <div className="page">
      {/* 제목은 화면에 보이지 않고 화면 읽기 프로그램에만 들린다 */}
      <h1 className="sr-only">내 친구</h1>
      <Requests count={data.requests.length} open={open} onClick={() => setOpen(!open)} />
      {made ? <p role="status" className="rounded-2xl bg-honey px-4 py-3 font-bold text-umber">{made} 님과 친구가 됐어요. 이제 편지를 쓸 수 있어요.</p> : null}
      {data.requests.length ? (
      <div id="finder" hidden={!open}>
      <div className="flex flex-col gap-4">
      {data.requests.map((r) => (
        <article key={r.id} className="card">
          <h3 className="text-[1.1rem] font-extrabold">{r.user.nick} 님이 친구가 되고 싶어 해요</h3>
          {r.greeting ? <p>“{r.greeting}”</p> : null}
          <button className="btn main" disabled={busy} onClick={() => (me.verified ? answer(r.id, r.user.nick, "accept") : router.push("/verify?back=/friends"))}>친구 할래요</button>
          <button className="btn line" disabled={busy} onClick={() => answer(r.id, r.user.nick, "reject")}>다음에요</button>
        </article>
      ))}
      </div>
      </div>
      ) : null}
      <Problem text={problem} />
      <section aria-label="친구 목록" className="-mt-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-x-2">
          <p className="text-[1.15rem] font-extrabold text-umber">친구<span className="mx-2 font-normal text-wheat" aria-hidden="true">|</span>{friends.length}명</p>
          <div role="group" aria-label="친구 순서" className="flex flex-wrap items-center">
            {[true, false].map((name) => (
              <Fragment key={String(name)}>
                {name ? null : <span className="mx-1 text-wheat" aria-hidden="true">|</span>}
                <button className={`min-h-12 rounded-xl px-2 text-[max(19px,.95rem)] ${byName === name ? "bg-honey font-extrabold text-ink" : "text-soft underline underline-offset-4"}`} aria-pressed={byName === name} onClick={() => setByName(name)}>{name ? "가나다 순" : "친구추가 순"}</button>
              </Fragment>
            ))}
          </div>
        </div>
        {friends.length ? (
          // 메신저의 친구 목록처럼 상자 없이 한 줄에 한 사람씩 놓고, 편지함과 같은 선으로 나눈다. 누르면 바로 대화방으로 간다.
          <ul className="-mx-5 border-y border-line bg-white">
            {friends.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-x-3 border-b border-line px-5 py-1 last:border-0">
                <Link className="flex min-w-[min(8rem,100%)] flex-1 items-center gap-4 rounded-2xl py-1.5 active:bg-butter" href={`/letters/${c.id}?from=friends`} aria-label={`${c.user.nick} 님 편지함 열기`} onClick={wakeVoice}>
                  <span className="size-16 shrink-0 overflow-hidden rounded-[38%] [&_svg]:size-full"><Portrait who={c.user} photo={null} square /></span>
                  <b className="min-w-0 text-[1.3rem] leading-tight wrap-anywhere">{c.user.nick} 님</b>
                </Link>
                <Confirm label="친구 끊기" ask={`${c.user.nick} 님과 더는 편지를 주고받을 수 없고, 두 분의 대화방도 사라져요. 끊을까요?`} yes="끊을게요" onYes={async () => { await api("PATCH", `connections/${c.id}`, { action: "remove" }); if (made === c.user.nick) setMade(""); refresh(); await reload(); }} leaves />
              </li>
            ))}
          </ul>
        ) : <p className="text-soft">서로 인사를 나누면 여기에 친구가 생겨요.</p>}
      </section>
      {data.sent.length ? <section><h2>보낸 요청</h2>{data.sent.map((c) => <div key={c.id} className="item"><Name who={c.user} /></div>)}</section> : null}
      {me.admin ? null : <button className="btn plain self-center" aria-expanded={blocked} aria-controls="blocked" onClick={() => setBlocked(!blocked)}>{blocked ? "차단한 이웃 접기" : "차단한 이웃"}</button>}
      <section id="blocked" aria-label="차단한 이웃" hidden={!blocked}>{blocked ? <Blocked onFree={reload} /> : null}</section>
    </div>
  );
}
