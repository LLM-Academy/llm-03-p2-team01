"use client";
import { useState } from "react";
import { useMe } from "@/components/shell";
import { BUDDY } from "@/lib/options";
import { api, Confirm, enterAs, Problem, useAction } from "@/components/ui";

// 메뉴에는 없다. 발표하는 사람이 주소에 /demo를 쳐서 들어온다.
export default function DemoPage() {
  const { me, users } = useMe();
  const { busy, error, act } = useAction();
  const [said, setSaid] = useState("");
  return (
    <div className="page">
      <h1>시연용 가상 데이터</h1>
      <p>회원, 이야기, 걸음 수, 지표는 모두 지어낸 자료예요. 실제 이용자나 실증 결과가 아니에요.</p>
      <section className="flex flex-col gap-3">
        <h2>회원 바꾸기</h2>
        {users.map((u) => <button key={u.id} className="btn line" aria-pressed={u.id === me.id} disabled={busy || u.id === me.id} onClick={() => act(() => enterAs(u.id))}>{u.nick}{u.id === me.id ? " (지금 보는 회원)" : " 화면 보기"}</button>)}
        <Problem text={error} />
      </section>
      {me.admin ? null : (
        <section className="flex flex-col gap-3">
          <h2>{BUDDY.name}의 댓글</h2>
          <p>고민방에 글을 올리면 30분 뒤에 달려요.</p>
          <button className="btn line" disabled={busy} onClick={() => act(async () => { const r = await api<{ done: number }>("POST", "demo/comments", {}); setSaid(r.done ? "댓글이 달렸어요. 홈의 내 소식에서 볼 수 있어요." : "기다리는 글이 없어요. 고민방에 먼저 글을 올려 주세요."); })}>30분 지난 것으로 하기</button>
          {said ? <p role="status" className="font-bold">{said}</p> : null}
        </section>
      )}
      <section className="flex flex-col items-start gap-2">
        <h2>자료 되돌리기</h2>
        <Confirm label="시연 자료 처음으로 되돌리기" ask="시연 중 만든 이야기와 녹음이 모두 지워져요. 되돌릴까요?" yes="되돌릴게요" onYes={async () => { await api("POST", "demo/reset", {}); location.assign("/"); }} leaves />
      </section>
    </div>
  );
}
