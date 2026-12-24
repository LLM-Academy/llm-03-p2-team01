"use client";
import { WelfareRow } from "@/components/daily";
import Banner from "@/components/banner";
import HomeTabs from "@/components/home-tabs";
import MeetBar from "@/components/meet-bar";
import ScamTicker from "@/components/scam-ticker";
import { useMe } from "@/components/shell";
import { api, Loading, Problem, useAction, useApi } from "@/components/ui";
import type { Welfare } from "@/lib/daily";

type Home = {
  festival: boolean;
  care: { on: boolean; name: string; alert: { status: string } | null } | null;
  welfare: Welfare;
};

export default function Today() {
  const { me } = useMe();
  const { data, error, reload } = useApi<Home>("home", 5000);
  const care = useAction();
  if (!data) return <Loading error={error} reload={reload} />;
  return (
    <>
      {data.care?.alert?.status === "asked" ? (
        <section role="alert" className="flex flex-col gap-3 bg-coral p-5 text-white">
          <h2>{me.nick} 님, 오늘 괜찮으세요?</h2>
          <p>오늘 걸음이 거의 없어서 여쭤봐요. 밤 10시까지 답이 없으면 {data.care.name}에게 알려 드려요.</p>
          <button className="btn bg-white text-coral" disabled={care.busy} onClick={() => care.act(async () => { await api("POST", "care/ok", {}); await reload(); })}>네, 괜찮아요</button>
          <Problem text={care.error} />
        </section>
      ) : null}
      <div className="page gap-4! pt-1!">
        <div className="overflow-hidden rounded-2xl"><Banner /><ScamTicker /></div>
        {me.admin ? null : <MeetBar />}
        <HomeTabs festival={data.festival} />
        <WelfareRow item={data.welfare} />
        <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="text-[.95rem] text-soft underline">날씨 자료 Open-Meteo</a>
      </div>
    </>
  );
}
