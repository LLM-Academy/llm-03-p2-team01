"use client";
import { useState } from "react";
import { api, Problem, useAction } from "./ui";

export type Invited = { id: number; label: string; role: string; created_at: number; last_at: number | null; stopped_at: number | null; nick: string | null; joined_at: number | null };
const day = (at: number) => new Date(at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });

// 운영 화면의 초대 링크. 링크는 만든 직후에만 보이고 저장하지 않는다.
export default function Invites({ list, reload }: { list: Invited[]; reload: () => Promise<unknown> }) {
  const [label, setLabel] = useState("");
  const [made, setMade] = useState<{ label: string; url: string }>();
  const [copied, setCopied] = useState(false);
  const { busy, error, act } = useAction();
  const show = (label: string, token: string) => { setCopied(false); setMade({ label, url: `${location.origin}/in#${token}` }); };
  return (
    <section>
      <h2>초대 링크 {list.filter((v) => v.role === "member").length}개</h2>
      <form className="item" onSubmit={(e) => { e.preventDefault(); act(async () => { const { token } = await api<{ token: string }>("POST", "admin/invites", { label }); show(label, token); setLabel(""); await reload(); }); }}>
        <label className="flex flex-col gap-2 font-bold">누구에게 줄 링크인가요?<input id="invite-label" className="field font-normal" maxLength={20} placeholder="예: 해운대 어르신 1" value={label} onChange={(e) => setLabel(e.target.value)} /></label>
        <button className="btn main" disabled={busy || !label.trim()}>링크 만들기</button>
      </form>
      <Problem text={error} />
      {made ? (
        <div role="status" className="item bg-butter!">
          <p className="font-bold">{made.label} 링크예요. 지금만 보이니 바로 복사해 그분께만 보내 주세요.</p>
          <p id="invite-url" className="break-all">{made.url}</p>
          <button className="btn main" onClick={() => navigator.clipboard.writeText(made.url).then(() => setCopied(true), () => {})}>{copied ? "복사했어요" : "링크 복사하기"}</button>
        </div>
      ) : null}
      {list.map((v) => (
        <div key={v.id} className="item">
          <p className="font-bold">{v.label}{v.role === "admin" ? " (운영자)" : ""}</p>
          <p>{v.stopped_at ? "막은 링크예요." : v.role === "admin" ? "" : v.nick ? `${v.nick} 님으로 가입 · ${day(v.joined_at!)}` : "아직 가입하지 않았어요."} {v.last_at ? `마지막 접속 ${day(v.last_at)}` : "아직 열지 않았어요."}</p>
          {v.role === "member" ? (
            <>
              <button className="btn line" disabled={busy} onClick={() => act(async () => { const { token } = await api<{ token: string }>("PATCH", `admin/invites/${v.id}`, { action: "renew" }); show(v.label, token); await reload(); })}>새 링크로 바꾸기</button>
              {v.stopped_at ? null : <button className="btn line" disabled={busy} onClick={() => act(async () => { await api("PATCH", `admin/invites/${v.id}`, { action: "stop" }); await reload(); })}>링크 막기</button>}
            </>
          ) : null}
        </div>
      ))}
    </section>
  );
}
