"use client";
import { BUDDY } from "@/lib/options";
import Link from "next/link";
import PhotoForm from "@/components/photo-form";
import ProfileForm from "@/components/profile-form";
import { SubTabs, useMe } from "@/components/shell";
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
          <Link href="/meds" className="btn line">약 챙기기</Link>
          <PhotoForm key={`photo-${me.id}`} me={me} onSaved={refresh} />
          <ProfileForm key={me.id} me={me} action="저장하기" onSave={async (b) => { await api("PATCH", "me", b); refresh(); }} />
          {me.speech || me.tidy || me.tidyChat || me.comment || me.talk ? <section className="flex flex-col gap-2"><h2>말로 쓰기와 AI</h2><p>{[me.speech && "말씀을 글로 바꿀 때 목소리를 브라우저 회사의 서버로 보내는 데 동의하셨어요.", me.tidy && "고민방에서는 그 글을 AI 회사에 보내 정리해요.", me.tidyChat && "친구에게 보낼 말도 AI 회사에 보내 정리해요.", me.comment && `고민방에 올린 글을 AI ${BUDDY.name}가 읽고 댓글을 달아요.`, me.talk && `${BUDDY.name}와 나눈 이야기를 AI 회사(구글)에 보내는 데 동의하셨어요.`].filter(Boolean).join(" ")}</p><button className="btn line" disabled={busy} onClick={() => act(async () => { await api("POST", "me/speech", { on: false }); refresh(); })}>동의 거두기</button></section> : null}
          <section>
            <h2>차단한 이웃</h2>
            {blocks.data?.length ? blocks.data.map((p) => <div key={p.id} className="item"><Name who={p} /><button className="btn line" disabled={busy} onClick={() => act(async () => { await api("DELETE", `blocks/${p.id}`); await blocks.reload(); })}>차단 풀기</button></div>) : <p className="pt-2 text-soft">차단한 이웃이 없어요.</p>}
            <Problem text={error || blocks.error} />
          </section>
          {/* 잘못 누르지 않도록 접어 둔다. 내 정보를 모두 지울 길은 항상 남긴다. */}
          <details className="mt-10 text-[.95rem] text-soft">
            <summary className="flex min-h-11 cursor-pointer items-center">계정 관리</summary>
            <Confirm label="사랑방 떠나기" ask="내 이야기, 목소리, 사진, 대화, 안부 알림 정보가 모두 지워져요. 떠나시겠어요?" yes="모두 지우고 떠날게요" onYes={async () => { await api("DELETE", "me"); location.assign("/"); }} leaves />
          </details>
        </>
      )}
      <SubTabs />
    </div>
  );
}
