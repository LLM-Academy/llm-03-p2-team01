"use client";
import Link from "next/link";
import ProfileForm from "@/components/profile-form";
import { useMe } from "@/components/shell";
import { api, Confirm, Name, Problem, useAction, useApi, type Person } from "@/components/ui";

export default function Settings() {
  const { me, refresh } = useMe();
  const blocks = useApi<Person[]>("blocks");
  const { busy, error, act } = useAction();
  return (
    <div className="page">
      <h1>설정</h1>
      {me.admin ? <p>운영자 계정에는 회원 설정이 없어요.</p> : (
        <>
          <Link href="/care" className="btn line">자녀 안부 알림</Link>
          <ProfileForm key={me.id} me={me} action="저장하기" onSave={async (b) => { await api("PATCH", "me", b); refresh(); }} />
          <section>
            <h2>차단한 이웃</h2>
            {blocks.data?.length ? blocks.data.map((p) => <div key={p.id} className="item"><Name who={p} /><button className="btn line" disabled={busy} onClick={() => act(async () => { await api("DELETE", `blocks/${p.id}`); await blocks.reload(); })}>차단 풀기</button></div>) : <p className="pt-2 text-soft">차단한 이웃이 없어요.</p>}
            <Problem text={error || blocks.error} />
          </section>
          <Confirm label="온기마실 떠나기" ask="내 이야기, 목소리, 대화, 안부 알림 정보가 모두 지워져요. 떠나시겠어요?" yes="모두 지우고 떠날게요" onYes={async () => { await api("DELETE", "me"); location.assign("/"); }} />
        </>
      )}
      <Confirm label="시연 자료 처음으로 되돌리기" ask="시연 중 만든 이야기와 녹음이 모두 지워져요. 되돌릴까요?" yes="되돌릴게요" onYes={async () => { await api("POST", "demo/reset", {}); location.assign("/"); }} />
    </div>
  );
}
