"use client";
import { BUDDY } from "@/lib/options";
import Link from "next/link";
import Gate from "@/components/gate";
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
          {me.idOff ? null : me.verified ? <section className="flex flex-col items-start gap-2"><h2>본인 확인</h2><p>확인을 마쳤어요. 신분증 사진은 주민번호 뒷자리를 가린 채 보관하고 있어요.</p><Confirm label="동의 거두고 신분증 지우기" ask="신분증 사진을 지울까요? 다시 확인하실 때까지 이웃에게 글을 쓰거나 친구를 만나실 수 없어요." yes="지울게요" onYes={async () => { await api("DELETE", "me/id"); refresh(); }} leaves /></section> : <Gate />}
          {me.speech || me.tidy || me.tidyLetter || me.comment || me.talk ? <section className="flex flex-col gap-2"><h2>말로 쓰기와 AI</h2><p>{[me.speech && "말씀을 글로 바꿀 때 목소리를 브라우저 회사의 서버로 보내는 데 동의하셨어요.", me.tidy && "고민방에서는 그 글을 AI 회사에 보내 정리해요.", me.tidyLetter && "말로 쓰신 편지도 AI 회사에 보내 정리해요.", me.comment && `고민방에 올린 글을 AI ${BUDDY.name}가 읽고 댓글을 달아요.`, me.talk && `${BUDDY.name}와 나눈 이야기를 AI 회사(구글)에 보내는 데 동의하셨어요.`].filter(Boolean).join(" ")}</p><button className="btn line" disabled={busy} onClick={() => act(async () => { await api("POST", "me/speech", { on: false }); refresh(); })}>동의 거두기</button></section> : null}
          <section>
            <h2>차단한 이웃</h2>
            {blocks.data?.length ? blocks.data.map((p) => <div key={p.id} className="item"><Name who={p} /><button className="btn line" disabled={busy} onClick={() => act(async () => { await api("DELETE", `blocks/${p.id}`); await blocks.reload(); })}>차단 풀기</button></div>) : <p className="pt-2 text-soft">차단한 이웃이 없어요.</p>}
            <Problem text={error || blocks.error} />
          </section>
          {/* 잘못 누르지 않도록 접어 둔다. 내 정보를 모두 지울 길은 항상 남긴다. */}
          <details className="mt-10 text-[.95rem] text-soft">
            <summary className="flex min-h-11 cursor-pointer items-center">계정 관리</summary>
            <Confirm label="사랑방 떠나기" ask="내 이야기, 목소리, 사진, 편지, 안부 알림 정보가 모두 지워져요. 떠나시겠어요?" yes="모두 지우고 떠날게요" onYes={async () => { await api("DELETE", "me"); location.assign("/"); }} leaves />
          </details>
        </>
      )}
      <SubTabs />
    </div>
  );
}
