"use client";
import { useState } from "react";
import { GUS, LIKE_EXAMPLES, RELATIONS } from "@/lib/options";
import type { Me } from "./shell";
import { Problem, useAction } from "./ui";

export default function ProfileForm({ me, action, onSave }: { me: Me; action: string; onSave: (b: object) => Promise<unknown> }) {
  const [f, setF] = useState({ nick: me.nick ?? "", interests: me.interests ?? [], relation: me.relation ?? [], gu: me.gu ?? "", showGu: me.showGu ?? false, recommend: me.recommend ?? false });
  const { busy, error, act } = useAction();
  const set = (p: Partial<typeof f>) => setF({ ...f, ...p });
  const check = (k: "showGu" | "recommend", label: string) => (
    <label className="flex items-start gap-3 py-1"><input id={k} type="checkbox" className="mt-1 size-7 shrink-0 accent-bark" checked={f[k]} onChange={(e) => set({ [k]: e.target.checked })} /><span>{label}</span></label>
  );
  return (
    <form className="card gap-6!" onSubmit={(e) => { e.preventDefault(); act(async () => { await onSave(f); }); }}>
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
      <div>
        {f.gu ? check("showGu", "사는 시·군·구를 이웃 소개에 써도 돼요.") : null}
        {check("recommend", "비슷한 이웃을 서로 소개받을래요. 내 별명과 관심사, 올린 사진이 이웃에게 보여요.")}
      </div>
      <Problem text={error} />
      <button className="btn main big" disabled={busy}>{action}</button>
    </form>
  );
}
