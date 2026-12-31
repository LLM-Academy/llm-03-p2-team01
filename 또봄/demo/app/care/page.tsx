"use client";
import Link from "next/link";
import { useState } from "react";
import { BUDDY } from "@/lib/options";
import { useDraft, useMe } from "@/components/shell";
import { api, Confirm, Loading, Problem, useAction, useApi } from "@/components/ui";

type Care = { on: boolean; name: string; phone: string; steps: number | null; alert: { status: string; steps: number; message: string | null } | null; book: { on: boolean; next: string; message: string | null; written: boolean } };
const FLOW = [["저녁 8시", "하루 걸음이 10보 이하이면 먼저 괜찮으신지 여쭤봐요."], ["밤 10시까지", "‘네, 괜찮아요’를 누르시면 자녀에게 알리지 않아요."], ["답이 없으면", "자녀에게 전화해 보라는 문자를 보내요."]];

// 인생 이야기를 보내는 데 동의받기 전에 알려 드리는 것
const Facts = ({ to }: { to: string }) => (
  <ul className="flex list-disc flex-col gap-1 pl-5">
    <li>지금까지 적힌 인생 이야기를 일주일마다 {to}에게 문자로 보내요.</li>
    <li>{BUDDY.name}와 하신 이야기로 저절로 적힌 글이에요. 보낼 때마다 다시 여쭙지 않아요.</li>
    <li>언제든 그만두실 수 있어요. 이미 보낸 문자는 되돌릴 수 없어요.</li>
  </ul>
);

function Form({ onSaved }: { onSaved: () => Promise<unknown> }) {
  const [f, setF] = useState({ name: "", phone: "", agree: false, told: false, book: false });
  const { busy, error, act } = useAction();
  useDraft(!!f.name.trim() || !!f.phone.trim());
  const check = (k: "agree" | "told" | "book", label: string) => <label className="flex items-start gap-3"><input id={k} type="checkbox" className="mt-1 size-7 shrink-0 accent-bark" checked={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.checked })} /><span>{label}</span></label>;
  return (
    <form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); act(async () => { await api("POST", "care", f); await onSaved(); }); }}>
      <label className="flex flex-col gap-2 font-bold">누구에게 알릴까요?<input id="care-name" className="field font-normal" placeholder="예: 큰딸" maxLength={10} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
      <label className="flex flex-col gap-2 font-bold">자녀의 휴대전화 번호<input id="care-phone" className="field font-normal" type="tel" inputMode="tel" placeholder="010-0000-0000" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
      {check("agree", "하루 걸음 수를 안부 확인에 쓰고, 답이 없으면 자녀에게 알리는 데 동의해요.")}
      {check("told", "자녀에게 미리 이야기했어요.")}
      <section aria-label="인생 이야기 보내기" className="card gap-3!">
        <h2>인생 이야기도 보낼까요? (선택)</h2>
        <Facts to={f.name.trim() || "자녀"} />
        {check("book", "나의 인생 이야기를 일주일마다 이 번호로 보내는 데 동의해요.")}
      </section>
      <Problem text={error} />
      <button className="btn main big" disabled={busy}>안부 알림 켜기</button>
    </form>
  );
}
export default function CarePage() {
  const { me } = useMe();
  const { data, error, reload } = useApi<Care>("care");
  const { busy, error: problem, act } = useAction();
  if (!data) return <Loading error={error} reload={reload} />;
  const demo = (step: string) => act(async () => { await api("POST", "care/demo", { step }); await reload(); });
  return (
    <div className="page">
      <h1>자녀 안부 알림</h1>
      <p>움직임이 거의 없는 날, 괜찮으신지 여쭤보고 답이 없으면 자녀에게 알려요.</p>
      {data.on ? (
        <>
          <section className="card gap-3!">
            <h2>안부 알림이 켜져 있어요</h2>
            <p>{data.name} · {data.phone.replace(/(\d{3})(\d{3,4})(\d{4})/, "$1-$2-$3")}</p>
            <p className="font-bold">오늘 걸음: {data.steps === null ? "아직 기록이 없어요" : `${data.steps.toLocaleString()}보`}</p>
            {data.alert?.status === "asked" ? <><p role="status" className="text-[1.2rem] font-extrabold text-coral">{me.nick} 님, 오늘 괜찮으세요?</p><button className="btn main" disabled={busy} onClick={() => act(async () => { await api("POST", "care/ok", {}); await reload(); })}>네, 괜찮아요</button></> : null}
            {data.alert?.status === "ok" ? <p role="status" className="font-bold text-bark">괜찮다고 답하셨어요. 자녀에게 알리지 않았어요.</p> : null}
            <Confirm label="안부 알림 끄기" ask="자녀 번호와 알림 기록을 지우고, 인생 이야기도 보내지 않아요. 걸음 수는 내 소식에서 계속 볼 수 있어요. 끌까요?" yes="끌게요" onYes={async () => { await api("POST", "care", { on: false }); await reload(); }} />
          </section>
          <section aria-label="인생 이야기 보내기" className="card gap-3!">
            {data.book.on ? (
              <>
                <h2>인생 이야기를 일주일마다 보내요</h2>
                <p>다음에 보내는 날: <b>{data.book.next}</b> 오전 10시</p>
                <p>{data.book.written ? "새로 적힌 것이 없는 주에는 보내지 않아요." : "아직 적힌 이야기가 없어요. 이야기가 적히면 보내요."}</p>
                {data.book.written ? <Link href="/book" className="btn line">보낼 글 보기</Link> : null}
                <Confirm label="인생 이야기 그만 보내기" ask={`이제 ${data.name}에게 인생 이야기를 보내지 않을까요? 안부 알림은 그대로 켜져 있어요.`} yes="그만 보낼게요" leaves onYes={async () => { await api("POST", "care/book", { on: false }); await reload(); }} />
              </>
            ) : (
              <>
                <h2>인생 이야기도 보낼까요?</h2>
                <Facts to={data.name} />
                <button className="btn line" disabled={busy} onClick={() => act(async () => { await api("POST", "care/book", { on: true }); await reload(); })}>동의하고 보내기</button>
              </>
            )}
          </section>
          {data.book.message ? <section className="flex flex-col gap-2 rounded-3xl bg-umber p-5 text-white"><p className="font-bold text-honey">{data.name}에게 보낼 인생 이야기 문자</p><p className="whitespace-pre-line">{data.book.message}</p><p className="text-[.95rem]">시연 화면이라 실제로 보내지 않았어요.</p></section> : null}
          {data.alert?.status === "sent" ? <section className="flex flex-col gap-2 rounded-3xl bg-umber p-5 text-white"><p className="font-bold text-honey">{data.name}에게 보낼 문자</p><p>{data.alert.message}</p><p className="text-[.95rem]">시연 화면이라 실제로 보내지 않았어요.</p></section> : null}
          <section className="flex flex-col gap-3 rounded-3xl bg-honey p-5 text-umber">
            <h2>시연용 · 시간 앞당기기</h2>
            <p>가상 걸음 수입니다. 실제 걸음 수는 휴대전화 앱으로 만들 때 연결해요.</p>
            <Problem text={problem} />
            {[["still", "오늘 3걸음으로 두기"], ["walk", "오늘 2,140걸음으로 두기"], ["ask", "저녁 8시로 넘기기"], ["wait", "답 없이 밤 10시로 넘기기"], ...(data.book.on ? [["week", "인생 이야기 보내는 날로 넘기기"]] : [])].map(([s, l]) => <button key={s} className="btn border-2 border-umber bg-white" disabled={busy} onClick={() => demo(s)}>{l}</button>)}
            {data.steps !== null && data.steps > 10 ? <p role="status">충분히 걸은 날에는 여쭤보지 않아요.</p> : null}
          </section>
        </>
      ) : <Form onSaved={reload} />}
      <ol className="flex flex-col rounded-3xl bg-white px-5">{FLOW.map(([a, b]) => <li key={a} className="border-b border-line py-4 last:border-0"><p className="font-extrabold text-bark">{a}</p><p>{b}</p></li>)}</ol>
      <p className="font-semibold">응급 신고 서비스가 아니에요. 몸이 많이 불편하시면 바로 119에 전화하세요.</p>
      <p className="text-soft">위치나 {BUDDY.name}와 나눈 대화는 자녀에게 보내지 않아요. 인생 이야기는 따로 동의하신 때만 보내요. 휴대전화를 집에 두고 나가면 걸음이 기록되지 않아요.</p>
    </div>
  );
}
