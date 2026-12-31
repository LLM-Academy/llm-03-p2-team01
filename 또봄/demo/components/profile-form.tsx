"use client";
import { useState } from "react";
import { GUS, LIKE_EXAMPLES, RELATIONS } from "@/lib/options";
import { kmName, START_KM } from "@/lib/near";
import type { Me } from "./shell";
import { Problem, useAction } from "./ui";
import { VoiceTerms } from "./voice-consent";

// 이번에 바꾸신 동의만 담는다
export type Agree = { share?: boolean; voice?: boolean };

export default function ProfileForm({ me, action, joining = false, onSave }: { me: Me; action: string; joining?: boolean; onSave: (b: object, near: boolean, agree: Agree) => Promise<unknown> }) {
  const [f, setF] = useState({ nick: me.nick ?? "", interests: me.interests ?? [], relation: me.relation ?? [], gu: me.gu ?? "", showGu: me.showGu ?? false, recommend: me.recommend ?? false });
  const [picked, setPicked] = useState(false); // 이웃 소개를 이번에 직접 누르셨는지. 별명만 고치실 때는 위치를 여쭙지 않는다
  // 동의는 여기 체크 박스로만 켜고 끈다(사용자가 2026-12-31에 요청). 이웃과 만나기 동의는 신분증을 받지 않는 서버에만 있다
  const had = { share: me.verified, voice: me.speech || me.tidyLetter || me.talk };
  const [ok, setOk] = useState(had);
  const { busy, error, act } = useAction();
  const set = (p: Partial<typeof f>) => setF({ ...f, ...p });
  const check = (k: "showGu" | "recommend", label: string) => (
    <label className="flex items-start gap-3 py-1"><input id={k} type="checkbox" className="mt-1 size-7 shrink-0 accent-bark" checked={f[k]} disabled={k === "recommend" && me.noId && !joining && !ok.share} onChange={(e) => { set({ [k]: e.target.checked }); if (k === "recommend") setPicked(true); }} /><span>{label}</span></label>
  );
  return (
    <form className="card gap-6!" onSubmit={(e) => { e.preventDefault(); act(async () => { await onSave(f, picked && f.recommend, { ...(ok.share !== had.share && { share: ok.share }), ...(ok.voice !== had.voice && { voice: ok.voice }) }); }); }}>
      <label className="flex flex-col gap-2 font-bold">불러 드릴 별명<input id="nick" className="field font-normal" maxLength={10} value={f.nick} onChange={(e) => set({ nick: e.target.value })} /></label>
      <fieldset className="flex flex-wrap gap-2">
        <legend className="mb-2 font-bold">좋아하는 것 <span className="font-normal text-soft">(세 개까지)</span></legend>
        {[...new Set([...LIKE_EXAMPLES, ...(me.interests ?? [])])].map((t) => { const on = f.interests.includes(t); return <button type="button" key={t} className="chip disabled:opacity-50" aria-pressed={on} disabled={!on && f.interests.length >= 3} onClick={() => set({ interests: on ? f.interests.filter((x) => x !== t) : [...f.interests, t] })}>{t}</button>; })}
      </fieldset>
      <fieldset className="flex flex-wrap gap-2">
        <legend className="mb-2 font-bold">어떤 친구를 만나고 싶으세요? <span className="font-normal text-soft">(여러 개 고르셔도 돼요)</span></legend>
        {[...new Set([...RELATIONS, ...(me.relation ?? [])])].map((t) => { const on = f.relation.includes(t); return <button type="button" key={t} className="chip" aria-pressed={on} onClick={() => set({ relation: on ? f.relation.filter((x) => x !== t) : [...f.relation, t] })}>{t}</button>; })}
      </fieldset>
      <label className="flex flex-col gap-2 font-bold">사는 시·군·구 <select id="gu" className="field font-normal" value={f.gu} onChange={(e) => set({ gu: e.target.value })}><option value="">알리지 않을래요</option>{[...new Set([...GUS, ...(me.gu ? [me.gu] : [])])].map((g) => <option key={g}>{g}</option>)}</select></label>
      {joining ? null : <div>
        {f.gu ? check("showGu", "사는 시·군·구를 이웃 소개에 써도 돼요.") : null}
        {check("recommend", "내 근처, 나와 비슷한 이웃을 서로 소개 받을래요.")}
        <p className="pl-10 text-soft">켜시면 위치를 확인하고, 이웃에게 내 별명과 관심사, 올린 사진, “{kmName(START_KM)}” 같은 거리가 보여요. 끄시면 저장한 위치를 지워요.</p>
      </div>}
      {joining || me.idOff ? null : <div className="flex flex-col gap-2">
        {me.noId ? <>
          <label className="flex items-start gap-3 py-1"><input id="share" type="checkbox" className="mt-1 size-7 shrink-0 accent-bark" checked={ok.share} onChange={(e) => { setOk({ ...ok, share: e.target.checked }); if (!e.target.checked) set({ recommend: false }); }} /><span>내 별명과 내가 올린 이야기, 목소리, 사진을 보관하고 이웃에게 보여주는 데 동의해요.</span></label>
          <p className="pl-10 text-soft">끄시면 이웃에게 글을 쓰거나 친구를 만나실 수 없고, 이웃 소개도 꺼져요. 이미 올리신 글은 그대로 남아요.</p>
        </> : null}
        <label className="flex items-start gap-3 py-1"><input id="voice" type="checkbox" className="mt-1 size-7 shrink-0 accent-bark" checked={ok.voice} onChange={(e) => setOk({ ...ok, voice: e.target.checked })} /><span>말로 쓰기와 AI 사용에 동의해요.</span></label>
        {ok.voice && !had.voice ? <div className="flex flex-col gap-2 rounded-2xl bg-cream px-4 py-3"><VoiceTerms /></div> : <p className="pl-10 text-soft">목소리는 브라우저 회사로, 말로 쓰신 편지와 봄이와 나눈 말씀은 AI 회사(미국 구글)로 보내져요. 끄시면 보내지 않고, 다시 말로 쓰실 때 여쭤봐요.</p>}
      </div>}
      <Problem text={error} />
      <button className="btn main big" disabled={busy}>{action}</button>
    </form>
  );
}
