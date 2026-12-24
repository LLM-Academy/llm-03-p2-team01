"use client";
import Link from "next/link";
import type { Welfare } from "@/lib/daily";
import type { Weather } from "@/lib/weather";
import { api, Problem, useAction, useApi } from "./ui";

const SKY = {
  맑음: <><circle cx="20" cy="20" r="9" fill="#f0a91b" /><path d="M20 3v5M20 32v5M3 20h5M32 20h5M8 8l3.5 3.5M28.5 28.5 32 32M32 8l-3.5 3.5M11.5 28.5 8 32" stroke="#f0a91b" strokeWidth="3" strokeLinecap="round" /></>,
  흐림: <path d="M11 30a8 8 0 0 1 1-16 10 10 0 0 1 18 3 6.500 6.500 0 0 1 0 13z" fill="#7d95a0" />,
  비: <><path d="M11 24a7 7 0 0 1 1-14 10 10 0 0 1 18 3 5.500 5.500 0 0 1 0 11z" fill="#7d95a0" /><path d="M13 29l-2 6M21 29l-2 6M29 29l-2 6" stroke="#1f83a0" strokeWidth="3" strokeLinecap="round" /></>,
  눈: <><path d="M11 24a7 7 0 0 1 1-14 10 10 0 0 1 18 3 5.500 5.500 0 0 1 0 11z" fill="#7d95a0" /><g fill="#4c9dbd"><circle cx="12" cy="31" r="2.500" /><circle cx="20" cy="35" r="2.500" /><circle cx="28" cy="31" r="2.500" /></g></>,
};
// 홈 맨 위 오른쪽의 작은 날씨. 불러오지 못하면 아무것도 보여주지 않는다.
export function WeatherBadge() {
  const w = useApi<{ weather: Weather | null }>("weather", 1_800_000).data?.weather;
  if (!w) return null;
  return (
    <span role="img" aria-label={`지금 부산 날씨 ${w.sky}, ${w.now}도`} className="flex shrink-0 items-center gap-1.5 pr-3 font-bold">
      <svg width="30" height="30" viewBox="0 0 40 40" aria-hidden="true">{SKY[w.sky]}</svg>{w.now}°
    </span>
  );
}

export type Meds = { on: boolean; slots: { slot: string; at: number | null }[] };
const clock = new Intl.DateTimeFormat("ko-KR", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Seoul" });
export function MedsToday({ meds, onChange }: { meds: Meds; onChange: () => Promise<unknown> }) {
  const { busy, error, act } = useAction();
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {meds.slots.map((s) => (
          <button key={s.slot} className={`btn flex-1 flex-col gap-0! px-3! ${s.at ? "bg-bark text-white" : "line"}`} aria-pressed={!!s.at} disabled={busy} onClick={() => act(async () => { await api("POST", "meds/take", { slot: s.slot, on: !s.at }); await onChange(); })}>
            <span>{s.slot} 약</span><span className="text-[.95rem] font-semibold">{s.at ? `${clock.format(s.at)}에 드셨어요` : "먹었어요"}</span>
          </button>
        ))}
      </div>
      <Problem text={error} />
    </div>
  );
}
export const WelfareRow = ({ item }: { item: Welfare }) => (
  <Link href="/welfare" className="flex items-center justify-between gap-3 rounded-3xl bg-white px-5 py-4 shadow-[0_2px_10px_rgb(84_80_69/.08)]">
    <span className="flex min-w-0 flex-col"><span className="text-[.95rem] font-bold text-bark">오늘의 복지 소식</span><span className="leading-snug font-extrabold">{item.title}</span></span>
    <span className="shrink-0 font-bold text-bark underline underline-offset-4">보기</span>
  </Link>
);
