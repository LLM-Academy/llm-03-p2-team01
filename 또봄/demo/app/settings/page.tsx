"use client";
import { BUDDY } from "@/lib/options";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import Gate from "@/components/gate";
import { savePlace } from "@/components/place";
import Portrait from "@/components/portrait";
import ProfilePopup from "@/components/profile-popup";
import { useMe } from "@/components/shell";
import { api, Confirm, Problem, useAction } from "@/components/ui";

// 자주 쓰지 않는 설정은 이름만 나열하고 접어 둔다.
const Fold = ({ title, children }: { title: string; children: ReactNode }) => (
  <details className="group">
    <summary className="btn line w-full cursor-pointer list-none justify-between! [&::-webkit-details-marker]:hidden">
      <span>{title}</span>
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 shrink-0 group-open:rotate-180"><path d="m5 9 7 7 7-7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </summary>
    <div className="flex flex-col gap-3 pt-3 pb-4">{children}</div>
  </details>
);

export default function Settings() {
  const { me, storing, real, refresh } = useMe();
  const { busy, error, act } = useAction();
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState("");
  const info = [["좋아하는 것", me.interests.join(", ")], ["만나고 싶은 친구", me.relation.join(", ")], ["사는 곳", me.gu], ["이웃 소개", me.recommend ? "받고 있어요" : "받지 않아요"]];
  return (
    <div className="page">
      {/* 제목은 읽어 주는 기능에만 남긴다(사용자가 2026-12-31에 요청). 회원 설정이 없는 운영자에게는 보인다. */}
      <h1 className={me.admin ? "" : "sr-only"}>설정</h1>
      {me.admin ? <p>운영자 계정에는 회원 설정이 없어요.</p> : (
        <>
          {/* 내 정보, 자녀 안부 알림, 나의 인생 이야기까지 한 화면에 보이게, 남는 높이를 아래 두 칸이 채운다. 두 칸의 그림과 글자는 같은 자리에서 시작한다. 6.2rem은 위 여백과 하단 메뉴의 높이다. 낮은 휴대폰 화면(700px 이하)에서는 여백과 그림을 줄인다. */}
          <div className="-mt-2 flex min-h-[calc(100svh-6.2rem-env(safe-area-inset-bottom))] flex-col gap-3 [@media(max-height:700px)]:-mt-4 [@media(max-height:700px)]:min-h-[calc(100svh-5.8rem-env(safe-area-inset-bottom))] [@media(max-height:700px)]:gap-2">
          <section aria-label="내 정보" className="card gap-3! py-4! [@media(max-height:700px)]:gap-2! [@media(max-height:700px)]:py-3!">
            <div className="flex items-center gap-4">
            <div className="aspect-square w-[min(3.6rem,36%)] [@media(max-height:700px)]:w-[min(2.6rem,36%)] shrink-0 overflow-hidden rounded-[38%] [&_svg]:size-full"><Portrait who={me} photo={me.photo} /></div>
            <h2 className="min-w-0 text-[1.5rem]! break-all">{me.nick} 님</h2>
            </div>
            <dl className="flex w-full flex-col gap-1.5 [@media(max-height:700px)]:gap-0.5">{info.map(([k, v]) => <div key={k} className="flex flex-wrap justify-between gap-x-4 leading-snug"><dt className="text-soft">{k}</dt><dd className="ml-auto text-right font-bold">{v || "아직 적지 않았어요"}</dd></div>)}</dl>
            {saved ? <p role="status" className="font-bold text-bark">{saved}</p> : null}
            <button className="btn line w-full" onClick={() => { setSaved(""); setEditing(true); }}>내 정보 고치기</button>
            {editing ? <ProfilePopup key={me.id} me={me} onChange={refresh} onClose={() => setEditing(false)} onSaved={setSaved} /> : null}
          </section>
          {/* 걸음 수를 재거나 문자를 보내지 못하므로 실제 사용자에게는 보이지 않는다 */}
          {real ? null : <Link href="/care" className="btn bg-white text-ink min-h-[4.4rem]! [@media(max-height:700px)]:min-h-(--tall)! grow justify-start! gap-4! rounded-3xl! text-left! big shadow-[0_2px_10px_rgb(84_80_69/.08)] active:bg-butter">
            <span className="grid size-[min(3.6rem,18vw)] [@media(max-height:700px)]:size-[min(2.6rem,18vw)] shrink-0 place-items-center rounded-full bg-sun text-ink"><svg width="56%" height="56%" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 3h10a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM12.5 21h3" /></svg></span>
            자녀 안부 알림
          </Link>}
          <Link href="/book" className="btn bg-white text-ink min-h-[4.4rem]! [@media(max-height:700px)]:min-h-(--tall)! grow justify-start! gap-4! rounded-3xl! text-left! big shadow-[0_2px_10px_rgb(84_80_69/.08)] active:bg-butter">
            <span className="grid size-[min(3.6rem,18vw)] [@media(max-height:700px)]:size-[min(2.6rem,18vw)] shrink-0 place-items-center rounded-full bg-sun text-ink"><svg width="56%" height="56%" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 7c-3-2-6-2.500-10-2.500V21c4 0 7 .5 10 2.500 3-2 6-2.500 10-2.500V4.500C20 4.500 17 5 14 7zM14 7v16.500" /></svg></span>
            나의 인생 이야기
          </Link>
          </div>
          <div className="flex flex-col gap-4">
          {me.idOff ? null : me.noId ? (me.verified ? <Fold title="이웃과 만나기 동의"><p>내 별명과 올리신 글, 목소리, 사진을 이웃에게 보여주는 데 동의하셨어요.</p><Confirm label="동의 거두기" ask="동의를 거둘까요? 다시 동의하실 때까지 이웃에게 글을 쓰거나 친구를 만나실 수 없어요. 이미 올리신 글은 그대로 남으니, 지우고 싶으시면 글에서 지워 주세요." yes="거둘게요" onYes={async () => { await api("DELETE", "me/id"); refresh(); }} leaves /></Fold> : <Gate />) : me.verified ? <Fold title="본인 확인"><p>확인을 마쳤어요. 신분증 사진은 주민번호 뒷자리를 가린 채 보관하고 있어요.</p><Confirm label="동의 거두고 신분증 지우기" ask="신분증 사진을 지울까요? 다시 확인하실 때까지 이웃에게 글을 쓰거나 친구를 만나실 수 없어요." yes="지울게요" onYes={async () => { await api("DELETE", "me/id"); refresh(); }} leaves /></Fold> : <Gate />}
          {!me.idOff && (me.speech || me.tidyLetter || me.talk) ? <Fold title="말로 쓰기와 AI"><p>{[me.speech && "말씀을 글로 바꿀 때 목소리를 브라우저 회사의 서버로 보내는 데 동의하셨어요.", me.tidyLetter && "말로 쓰신 편지는 AI 회사에 보내 정리해요.", !me.idOff && me.talk && `${BUDDY.name}와 나눈 이야기를 AI 회사(구글)에 보내는 데 동의하셨어요.`].filter(Boolean).join(" ")}</p><button className="btn line" disabled={busy} onClick={() => act(async () => { await api("POST", "me/speech", { on: false }); refresh(); })}>동의 거두기</button></Fold> : null}
          {/* 바깥 보관소를 쓰는 서버에 가입한 회원에게만 보인다. 예시 회원(1000번 아래)의 자료는 보내지 않는다 */}
          {storing && me.id >= 1000 ? <Fold title="정보 보관">
            <p>{me.store ? "별명, 좋아하는 것, 만나고 싶은 친구, 사는 구, 가입한 때, 인생 이야기를 외부 보관 서비스(Supabase)에 보관하고 있어요. 또봄을 떠나시면 지워요." : "지금은 따로 보관하지 않아서 적어 둔 글이 사라질 수 있어요. 켜시면 별명, 좋아하는 것, 만나고 싶은 친구, 사는 구, 가입한 때, 인생 이야기를 외부 보관 서비스(Supabase)에 또봄을 떠나시거나 그만두실 때까지 보관해요."}</p>
            {me.store ? <Confirm label="보관 그만두기" ask="보관해 둔 정보와 인생 이야기를 지울까요? 또봄은 그대로 쓰실 수 있지만, 적어 둔 글이 사라질 수 있어요." yes="지울게요" leaves onYes={async () => { await api("POST", "me/store", { on: false }); refresh(); }} /> : <button className="btn line" disabled={busy} onClick={() => act(async () => { await api("POST", "me/store", { on: true }); refresh(); })}>동의하고 보관하기</button>}
          </Fold> : null}
          <Problem text={error} />
          {/* 맨 아래에 둔다. 누르면 한 번 더 여쭤본 뒤에 지운다. */}
          <Confirm label="또봄 떠나기" ask="내 이야기, 목소리, 사진, 편지, 인생 이야기, 안부 알림 정보가 모두 지워져요. 떠나시겠어요?" yes="모두 지우고 떠날게요" onYes={async () => { await api("DELETE", "me"); savePlace(null); location.assign("/"); }} leaves />
          </div>
        </>
      )}
    </div>
  );
}
