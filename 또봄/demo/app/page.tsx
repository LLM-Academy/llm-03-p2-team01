"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import HomeTabs from "@/components/home-tabs";
import ScamPopup from "@/components/scam-popup";
import ScamTicker from "@/components/scam-ticker";
import { useMe } from "@/components/shell";
import { api, Loading, Problem, useAction, useApi } from "@/components/ui";

type Home = {
  care: { on: boolean; name: string; alert: { status: string } | null } | null;
};

export default function Today() {
  const { me } = useMe();
  // 운영자의 홈은 운영 화면이다. 뒤로 가기로 다시 걸리지 않게 바꿔 끼운다
  const router = useRouter();
  useEffect(() => { if (me.admin) router.replace("/admin"); }, [me.admin, router]);
  const { data, error, reload } = useApi<Home>("home", 5000);
  const care = useAction();
  if (!data || me.admin) return <Loading error={error} reload={reload} />;
  return (
    <>
      {/* 안부를 여쭙는 동안에는 가리지 않게 사기 조심 팝업을 띄우지 않는다 */}
      {data.care?.alert?.status === "asked" ? (
        <section role="alert" className="flex flex-col gap-3 bg-coral p-5 text-white">
          <h2>{me.nick} 님, 오늘 괜찮으세요?</h2>
          <p>오늘 걸음이 거의 없어서 여쭤봐요. 밤 10시까지 답이 없으면 {data.care.name}에게 알려 드려요.</p>
          <button className="btn bg-white text-coral" disabled={care.busy} onClick={() => care.act(async () => { await api("POST", "care/ok", {}); await reload(); })}>네, 괜찮아요</button>
          <Problem text={care.error} />
        </section>
      ) : <ScamPopup />}
      <div className="page gap-4! pt-1!">
        <h1 className="sr-only">홈</h1>
        <HomeTabs />
        <ScamTicker />
      </div>
    </>
  );
}
