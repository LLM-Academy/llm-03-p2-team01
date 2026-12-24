"use client";
import Link from "next/link";
import { useState } from "react";
import { SubTabs } from "@/components/shell";
import { api, Loading, Name, PostPhoto, Problem, Said, useAction, useApi, type Person, type PostView, type Voice } from "@/components/ui";

type Rate = { num: number; den: number; unknown?: number };
type Item = { photo?: number | null; id: number; title?: string; reason?: string; author: Person; text: string | null; voice: Voice };
type Admin = { metrics: { members: number; repeat: Rate; firstReply: Rate }; ids: Item[]; unanswered: PostView[]; entries: Item[]; reports: Item[] };
const Gauge = ({ title, r, goal, note }: { title: string; r: Rate; goal: number; note: string }) => {
  const v = r.den ? Math.round((r.num / r.den) * 100) : null;
  return (
    <div className="flex flex-col gap-2 border-b border-line py-5">
      <h3 className="font-bold">{title}</h3>
      <p className="text-[2.4rem] leading-none font-extrabold text-bark">{v === null ? "측정 전" : `${v}%`} <span className="text-[1rem] font-semibold text-soft">{r.den}명 중 {r.num}명</span></p>
      <div className="relative h-4 rounded-full bg-butter" aria-hidden="true"><div className="h-full rounded-full bg-bark" style={{ width: `${v ?? 0}%` }} /><div className="absolute -inset-y-1 w-1 bg-coral" style={{ left: `${goal}%` }} /></div>
      <p className="text-[.95rem] text-soft">빨간 선은 잠정 목표 {goal}%. {note}</p>
    </div>
  );
};
export default function AdminPage() {
  const { data, error, reload } = useApi<Admin>("admin", 5000);
  const { busy, error: problem, act } = useAction();
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [q, setQ] = useState({ topic: "", text: "" });
  if (!data) return <Loading error={error} reload={reload} />;
  const send = (method: string, path: string, b: object) => act(async () => { await api(method, path, b); await reload(); });
  const none = (list: unknown[], text: string) => (list.length ? null : <p className="pt-2 text-soft">{text}</p>);
  return (
    <div className="page">
      <h1>운영 화면</h1>
      <p className="rounded-xl bg-honey px-4 py-3 font-bold">가상 회원 {data.metrics.members}명으로 계산한 값입니다. 실증 결과가 아닙니다.</p>
      <Problem text={problem} />
      <section><h2>본인 확인 {data.ids.length}개</h2>{none(data.ids, "확인할 신분증이 없어요.")}{data.ids.map((u) => (
        <div key={u.id} className="item"><Name who={u.author} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/media/${u.photo}`} alt="뒷자리를 가린 신분증" className="w-full rounded-2xl object-contain" />
          <p>생년월일이 만 65세 이상인지 봐 주세요. 뒷자리가 보이면 다시 찍어 달라고 해 주세요. 그 사진은 바로 지워져요.</p>
          <button className="btn main" disabled={busy} onClick={() => send("PATCH", `admin/ids/${u.id}`, { action: "approve" })}>확인했어요</button>
          <button className="btn line" disabled={busy} onClick={() => send("PATCH", `admin/ids/${u.id}`, { action: "retry" })}>다시 찍어 달라고 하기</button>
        </div>))}</section>
      <section>
        <h2>관계가 이어지고 있나요?</h2>
        <Gauge title="4주 반복 교류율" r={data.metrics.repeat} goal={30} note={`새 이웃과 서로 다른 2일 이상 대화를 주고받은 회원입니다. 가입한 지 28일이 지난 회원만 셉니다. 지인 여부를 모르는 ${data.metrics.repeat.unknown}명은 뺐습니다.`} />
        <Gauge title="첫 답장 도달" r={data.metrics.firstReply} goal={60} note="첫 이야기를 올리고 48시간 안에 다른 회원의 답장을 받은 회원입니다." />
      </section>
      <section><h2>답장을 기다리는 이야기 {data.unanswered.length}개</h2>{none(data.unanswered, "모든 이야기에 답장이 있어요.")}{data.unanswered.map((p) => <div key={p.id} className="item"><Name who={p.author} at={p.at} /><PostPhoto post={p} /><Said text={p.text} voice={p.voice} /><Link className="btn line" href={`/posts/${p.id}`}>운영자로 답하기</Link></div>)}</section>
      <section><h2>노래잔치 검토 {data.entries.length}개</h2>{none(data.entries, "검토할 작품이 없어요.")}{data.entries.map((e) => (
        <div key={e.id} className="item"><Name who={e.author} /><p className="font-bold">{e.title}</p><Said text={e.text} voice={e.voice} />
          <button className="btn main" disabled={busy} onClick={() => send("PATCH", `admin/entries/${e.id}`, { action: "approve" })}>승인하기</button>
          <label className="flex flex-col gap-2 font-bold">보완할 내용<input id={`note-${e.id}`} className="field font-normal" value={notes[e.id] ?? ""} onChange={(x) => setNotes({ ...notes, [e.id]: x.target.value })} /></label>
          <button className="btn line" disabled={busy} onClick={() => send("PATCH", `admin/entries/${e.id}`, { action: "revise", note: notes[e.id] })}>보완 요청하기</button>
        </div>))}</section>
      <section><h2>신고 {data.reports.length}개</h2>{none(data.reports, "처리할 신고가 없어요.")}{data.reports.map((r) => <div key={r.id} className="item"><p className="font-bold text-coral">{r.reason}</p><Name who={r.author} />{/* eslint-disable-next-line @next/next/no-img-element */}
{r.photo ? <img src={`/api/media/${r.photo}`} alt="신고된 사진" className="max-h-72 rounded-2xl object-contain" /> : null}<Said text={r.text} voice={r.voice} /><button className="btn main" disabled={busy} onClick={() => send("PATCH", `admin/reports/${r.id}`, { action: "hide" })}>내용 숨기기</button><button className="btn line" disabled={busy} onClick={() => send("PATCH", `admin/reports/${r.id}`, { action: "dismiss" })}>문제없음</button></div>)}</section>
      <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); act(async () => { await api("POST", "admin/prompts", q); setQ({ topic: "", text: "" }); await reload(); }); }}>
        <h2>오늘의 고민 바꾸기</h2>
        <label className="flex flex-col gap-2 font-bold">주제<input id="topic" className="field font-normal" maxLength={10} placeholder="예: 은퇴 후 하루" value={q.topic} onChange={(e) => setQ({ ...q, topic: e.target.value })} /></label>
        <label className="flex flex-col gap-2 font-bold">고민<textarea id="question" className="field font-normal" rows={2} maxLength={60} value={q.text} onChange={(e) => setQ({ ...q, text: e.target.value })} /></label>
        <button className="btn main" disabled={busy}>오늘의 고민으로 올리기</button>
      </form>
      <SubTabs />
    </div>
  );
}
