"use client";
import Link from "next/link";
import type { Welfare } from "@/lib/daily";

export const WelfareRow = ({ item }: { item: Welfare }) => (
  <Link href="/welfare" className="flex items-center justify-between gap-3 rounded-3xl bg-white px-5 py-4 shadow-[0_2px_10px_rgb(84_80_69/.08)]">
    <span className="flex min-w-0 flex-col"><span className="text-[.95rem] font-bold text-bark">오늘의 복지 소식</span><span className="leading-snug font-extrabold">{item.title}</span></span>
    <span className="shrink-0 font-bold text-bark underline underline-offset-4">보기</span>
  </Link>
);
