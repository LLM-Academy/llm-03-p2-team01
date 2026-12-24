"use client";
import Link from "next/link";
import type { Welfare } from "@/lib/daily";
import { api, Problem, useAction } from "./ui";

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
