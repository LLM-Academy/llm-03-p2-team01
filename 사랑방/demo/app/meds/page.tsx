"use client";
import { useState } from "react";
import { MedsToday, type Meds } from "@/components/daily";
import { api, Confirm, Loading, Problem, useAction, useApi } from "@/components/ui";

const SLOTS = ["아침", "점심", "저녁", "자기 전"];
export default function MedsPage() {
  const { data, error, reload } = useApi<Meds>("meds");
  const [slots, setSlots] = useState<string[]>([]);
  const [agree, setAgree] = useState(false);
  const { busy, error: problem, act } = useAction();
  if (!data) return <Loading error={error} reload={reload} />;
  return (
    <div className="page">
      <h1>약 챙기기</h1>
      <p>약을 드신 뒤 한 번 눌러 두세요. 드셨는지 헷갈릴 때 시간을 보고 확인할 수 있어요.</p>
      {data.on ? (
        <>
          <MedsToday meds={data} onChange={reload} />
          <p className="text-soft">잘못 누르셨으면 한 번 더 누르세요. 기록은 매일 새로 시작해요.</p>
          <Confirm label="약 챙기기 그만두기" ask="약 기록을 모두 지워요. 그만둘까요?" yes="그만둘게요" onYes={async () => { await api("POST", "meds", { slots: [] }); await reload(); }} />
        </>
      ) : (
        <form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); act(async () => { await api("POST", "meds", { slots, agree }); await reload(); }); }}>
          <fieldset className="flex flex-wrap gap-2"><legend className="mb-2 font-bold">약을 언제 드세요?</legend>{SLOTS.map((s) => <button type="button" key={s} className="chip" aria-pressed={slots.includes(s)} onClick={() => setSlots(slots.includes(s) ? slots.filter((x) => x !== s) : [...slots, s])}>{s}</button>)}</fieldset>
          <label className="flex items-start gap-3"><input id="meds-agree" type="checkbox" className="mt-1 size-7 shrink-0 accent-bark" checked={agree} onChange={(e) => setAgree(e.target.checked)} /><span>약을 드신 시각을 보관하는 데 동의해요. 나에게만 보이고 언제든 지울 수 있어요.</span></label>
          <Problem text={problem} />
          <button className="btn main" disabled={busy}>시작하기</button>
        </form>
      )}
      <p className="text-soft">약 이름은 묻지 않아요. 드시는 양이나 방법은 의사나 약사의 말씀을 따르세요. 아직 시간에 맞춰 알려 드리지는 못해요.</p>
    </div>
  );
}
