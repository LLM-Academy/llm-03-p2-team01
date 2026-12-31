"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import Composer from "./composer";
import { useMe } from "./shell";
import { api, Envelope, Problem, useAction, wakeVoice, type Person, type Tie, useBackClose } from "./ui";

// 친구 요청에 담을 인사. 말로 쓰거나 직접 쓴다. 글로 바꾸기만 하고 AI에는 보내지 않는다.
export default function Greet({ who, onDone, onCancel }: { who: Person; onDone: () => void; onCancel: () => void }) {
  // 인사말 칸이 떠 있는 동안 휴대폰 뒤로 가기를 누르면 칸만 닫는다.
  const dismiss = useBackClose(true, onCancel);
  return (
    <div className="flex flex-col gap-4 rounded-3xl bg-butter p-5">
      <h2>{who.nick} 님께 보낼 인사</h2>
      <Composer brief limit={200} audience={`${who.nick} 님만 볼 수 있어요.`} action="친구 요청 보내기" onSend={async (p) => { await api("POST", "connections", { userId: who.id, greeting: p.text }); dismiss(); onDone(); }} />
      <button className="btn plain" onClick={dismiss}>그만두기</button>
    </div>
  );
}

const Friend = () => <svg width="26" height="26" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0"><path d="M11 13a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9zM3 24c0-5 3.500-8 8-8s8 3 8 8M22 8v8M18 12h8" /></svg>;

// 글을 보고 글쓴이에게 친구 요청을 보낸다. 지금 관계에 따라 다른 버튼을 보여준다.
export function Befriend({ who, tie, onDone }: { who: Person; tie: Tie; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  if (tie.state === "off") return null;
  if (tie.state === "sent") return <p className="px-1 font-bold text-bark">{who.nick} 님께 친구 요청을 보냈어요.</p>;
  if (tie.state === "received") return <Link className="btn line" href="/friends"><Friend />친구 요청이 와 있어요</Link>;
  if (tie.state === "friend") return <Link className="btn line" href={`/letters/${tie.box}`} onClick={wakeVoice}><Envelope />편지함 열기</Link>;
  if (open) return <Greet who={who} onCancel={() => setOpen(false)} onDone={() => { setOpen(false); onDone(); }} />;
  return <button className="btn line" onClick={() => setOpen(true)}><Friend />친구 요청</button>;
}

// 이야기방에서는 인사말을 쓰지 않고 한 번에 요청한다. 받는 분이 어디서 보고 요청했는지 알 수 있게 정해 둔 인사가 함께 간다.
const HELLO = "이야기방에서 글을 보고 반가워서 친구 요청을 드려요.";
const CHIP = "inline-flex min-h-(--tall) w-min min-w-(--tall) shrink-0 items-center justify-center rounded-2xl border-2 border-wheat bg-white px-1 text-center leading-tight font-bold text-umber active:bg-butter";
// 목록에서 이름 옆에 붙는 작은 버튼이라, 이름이 줄지 않게 그림을 빼고 두 줄로 적는다. 오른쪽에 같은 크기의 듣기가 온다.
export function AddNeighbor({ who, tie, onDone }: { who: Person; tie: Tie; onDone: () => Promise<unknown> }) {
  const { me } = useMe();
  const router = useRouter();
  const path = usePathname();
  const { busy, error, act } = useAction();
  if (tie.state === "off" || me.admin || !who.id || who.admin || who.id === me.id) return null;
  if (tie.state === "sent") return <p className="shrink-0 font-bold text-bark">요청 보냄</p>;
  if (tie.state === "received") return <Link className={CHIP} href="/friends">요청 확인</Link>;
  if (tie.state === "friend") return <Link className={CHIP} href={`/letters/${tie.box}`} onClick={wakeVoice}>편지함</Link>;
  const add = () => {
    if (!me.verified) return router.push(`/verify?back=${encodeURIComponent(path)}`);
    act(async () => { await api("POST", "connections", { userId: who.id, greeting: HELLO }); await onDone(); });
  };
  return (
    <>
      <button type="button" className={CHIP} aria-label={`${who.nick} 님께 친구 요청`} disabled={busy} onClick={add}>친구 요청</button>
      {error ? <div className="w-full"><Problem text={error} /></div> : null}
    </>
  );
}
