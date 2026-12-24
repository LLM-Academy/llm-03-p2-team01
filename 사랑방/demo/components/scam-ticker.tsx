"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { SCAMS } from "@/lib/scams";

// 홈의 탭 아래에 있는 보이스피싱 안내. 7초마다 바뀌고 멈출 수 있다.
export default function ScamTicker() {
  const [i, setI] = useState(0);
  const [on, setOn] = useState(true);
  useEffect(() => {
    if (!on || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((n) => (n + 1) % SCAMS.length), 7000);
    return () => clearInterval(t);
  }, [on]);
  return (
    <section aria-label="사기 조심" className="flex flex-wrap items-center overflow-hidden rounded-3xl bg-butter text-umber">
      {/* 모든 문장을 같은 자리에 겹쳐 두어, 내용이 바뀌어도 높이가 그대로다. */}
      <Link href="/scam" className="grid min-w-0 flex-1 basis-[9rem] py-3 pl-5">
        {SCAMS.map((s, n) => (
          <span key={s.kind} className={`col-start-1 row-start-1 flex flex-col ${n === i ? "" : "invisible"}`}>
            <span className="text-[.95rem] font-bold">사기 조심 · {s.kind}</span>
            <span className="leading-snug font-extrabold">{s.text}</span>
          </span>
        ))}
      </Link>
      <button className="btn px-4! underline underline-offset-4" onClick={() => setOn(!on)}>{on ? "멈추기" : "넘기기"}</button>
    </section>
  );
}
