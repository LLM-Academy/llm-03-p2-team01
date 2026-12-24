"use client";
import { Listen, Loading, useApi } from "@/components/ui";
import type { Welfare } from "@/lib/daily";

export default function WelfarePage() {
  const { data, error, reload } = useApi<{ checked: string; items: Welfare[] }>("welfare");
  if (!data) return <Loading error={error} reload={reload} />;
  return (
    <div className="page">
      <h1>복지 소식</h1>
      <p>{data.checked}에 확인한 내용이에요. 조건이 바뀔 수 있으니 가시기 전에 전화로 물어보세요.</p>
      <section>
        {data.items.map((w) => (
          <article key={w.id} className="item">
            <h2>{w.title}</h2>
            <p className="font-bold text-bark">{w.who}</p>
            <p>{w.body}</p>
            <div className="flex flex-wrap gap-3"><Listen text={`${w.title}. ${w.who}. ${w.body}`} /><a className="btn main" href={`tel:${w.tel}`}>{w.telName} {w.tel}</a></div>
            <a className="text-[.95rem] text-soft underline" href={w.url} target="_blank" rel="noreferrer">출처: {w.source}</a>
          </article>
        ))}
      </section>
    </div>
  );
}
