"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Portrait, { drawn } from "@/components/portrait";
import { useMe } from "@/components/shell";
import { api, Confirm, Loading, Name, Problem, useAction, useApi, wakeVoice, type Person } from "@/components/ui";

type Friends = { requests: { id: number; user: Person; photo: number | null; greeting: string }[]; friends: { id: number; user: Person }[]; sent: { id: number; user: Person }[] };

const ASK = "M4 7h20v14H4zM4 8l10 7 10-7";
// 맨 위에 늘 있는 친구 요청 상자. 받은 요청이 있으면 오른쪽 끝에 개수를 크게 보이고, 누르면 아래에 받은 요청과 보낸 요청이 열린다(사용자가 2026-12-31에 요청). 개수는 대답하실 일이 있는 받은 요청만 센다. 둘 다 없으면 누를 것이 없다고 글로만 알린다.
function Requests({ count, sent, open, onClick }: { count: number; sent: number; open: boolean; onClick: () => void }) {
  const box = "flex w-full flex-wrap items-center gap-x-4 max-[359px]:gap-x-2 gap-y-2 rounded-3xl px-5 py-6 text-left shadow-[0_2px_10px_rgb(84_80_69/.08)]";
  const body = (
    <>
      <span className={`grid size-[min(68px,16vw)] shrink-0 place-items-center rounded-full text-ink ${count ? "bg-sun" : "bg-butter"}`}><svg width="56%" height="56%" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={ASK} /></svg></span>
      <span className="min-w-0 flex-[1_1_4rem]">
        <span className="block text-[max(19px,min(1.4rem,7.5vw))] leading-tight font-extrabold text-umber">
          친구 요청
        </span>
        <span className={`mt-1 block text-[max(19px,min(1rem,6vw))] leading-snug ${count || sent ? "font-bold underline underline-offset-4" : "text-soft"}`}>{!count && !sent ? "받은 요청이 없어요" : open ? "접기" : count ? "펼치기" : `보낸 요청 ${sent}개 보기`}</span>
      </span>
      {count ? <span className="ml-auto grid h-[min(56px,14vw)] min-w-[min(56px,14vw)] shrink-0 place-items-center rounded-full bg-coral px-2 text-[max(24px,min(2rem,9vw))] leading-none font-extrabold text-white">{count}<span className="sr-only">개</span></span> : null}
    </>
  );
  if (!count && !sent) return <div className={`${box} bg-white`}>{body}</div>;
  return (
    <button className={`${box} ${count ? "bg-butter active:bg-honey" : "bg-white active:bg-butter"}`} aria-expanded={open} aria-controls="finder" onClick={onClick}>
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
  const [blocked, setBlocked] = useState(false);
  const { busy, error: problem, act } = useAction();
  if (!data) return <Loading error={error} reload={reload} />;
  // 친구는 늘 별명의 가나다순으로 놓는다.
  const friends = [...data.friends].sort((a, b) => a.user.nick.localeCompare(b.user.nick, "ko"));
  const answer = (id: number, nick: string, action: string) => act(async () => { await api("PATCH", `connections/${id}`, { action }); setMade(action === "accept" ? nick : ""); if (data.requests.length === 1 && !data.sent.length) setOpen(false); refresh(); await reload(); });
  return (
    <div className="page">
      {/* 제목은 화면에 적지 않고 읽어 주는 기능에만 남긴다. 하단 메뉴가 지금 화면을 알려 준다(사용자가 2026-12-31에 요청). */}
      <h1 className="sr-only">친구</h1>
      <Requests count={data.requests.length} sent={data.sent.length} open={open} onClick={() => setOpen(!open)} />
      {made ? <p role="status" className="rounded-2xl bg-honey px-4 py-3 font-bold text-umber">{made} 님과 친구가 됐어요. 이제 편지를 쓸 수 있어요.</p> : null}
      {data.requests.length || data.sent.length ? (
      <div id="finder" hidden={!open}>
      <div className="flex flex-col gap-4">
      {data.requests.map((r) => (
        <article key={r.id} className="card">
          {/* 새 이웃 만나기에서 보던 얼굴과 같은 사진을 보여준다. 큰 글자에서는 글이 사진 아래로 내려간다. */}
          <div className="flex flex-wrap items-center gap-4">
            <span className="size-20 shrink-0 overflow-hidden rounded-[38%] [&_svg]:size-full"><Portrait who={r.user} photo={r.photo} square face /></span>
            <div className="flex min-w-[min(8rem,100%)] flex-1 flex-col gap-1">
              <h3 className="text-[1.1rem] font-extrabold">{r.user.nick} 님이 친구가 되고 싶어 해요</h3>
              {!r.photo && drawn(r.user.id) ? <span className="self-start rounded-full bg-butter px-2 text-[.95rem] leading-tight whitespace-nowrap text-umber">시연용</span> : null}
            </div>
          </div>
          {r.greeting ? <p>“{r.greeting}”</p> : null}
          <button className="btn main" disabled={busy} onClick={() => (me.verified ? answer(r.id, r.user.nick, "accept") : router.push("/verify?back=/friends"))}>친구 할래요</button>
          <button className="btn line" disabled={busy} onClick={() => answer(r.id, r.user.nick, "reject")}>다음에요</button>
        </article>
      ))}
      {data.sent.length ? <section className="card"><h2>보낸 요청</h2><p className="text-soft">상대가 ‘친구 할래요’를 누르면 친구가 돼요.</p>{data.sent.map((c) => <Name key={c.id} who={c.user} />)}</section> : null}
      </div>
      </div>
      ) : null}
      <Problem text={problem} />
      <section aria-label="친구 목록" className="-mt-3">
        <p className="mb-3 text-[1.15rem] font-extrabold text-umber">친구 {friends.length}명</p>
        {friends.length ? (
          // 메신저의 친구 목록처럼 상자 없이 한 줄에 한 사람씩 놓고, 둘째 사람부터 편지함처럼 이름 위에만 짧고 옅은 선을 긋는다(사용자가 2026-12-31에 고름). 누르면 바로 대화방으로 간다.
          <ul className="-mx-5 bg-white py-2">
            {friends.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-x-3 px-5 py-1 relative not-first:before:absolute not-first:before:top-0 not-first:before:right-5 not-first:before:left-[6.25rem] not-first:before:h-px not-first:before:bg-line">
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
      {me.admin ? null : <button className="btn plain self-center" aria-expanded={blocked} aria-controls="blocked" onClick={() => setBlocked(!blocked)}>{blocked ? "차단한 이웃 접기" : "차단한 이웃"}</button>}
      <section id="blocked" aria-label="차단한 이웃" hidden={!blocked}>{blocked ? <Blocked onFree={reload} /> : null}</section>
    </div>
  );
}
