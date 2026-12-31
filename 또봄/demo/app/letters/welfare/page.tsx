"use client";
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useMe } from "@/components/shell";
import { api, letterDay, Loading, useApi } from "@/components/ui";
import WelfareFace from "@/components/welfare-face";
import type { News } from "@/lib/welfare";

type Item = News & { at: number; unread: boolean; job: boolean };
const TABS = [{ job: false, label: "복지", name: "복지 소식 알리미", none: "아직 온 복지 소식이 없어요." }, { job: true, label: "일자리", name: "일자리 소식 알리미", none: "지금은 일자리 소식이 없어요." }];

// 복지 소식 알리미의 대화방. 소식은 봉투 없이 제목만 바로 보이고, 자세한 내용은 링크에서 본다. 답장이나 말하기는 없다.
// 복지와 일자리를 탭으로 나누고, 보지 않은 소식의 수를 탭에 적는다. 탭을 열면 그 탭의 소식만 읽은 것이 된다.
export default function WelfareRoom() {
  const { refresh } = useMe();
  const { data, error, reload } = useApi<{ items: Item[] }>("welfare", 5000);
  const [job, setJob] = useState(false);
  const shown = useRef<boolean>(undefined); // 자리를 맞춰 둔 탭
  const news = data?.items.filter((w) => w.unread && w.job === job).map((w) => w.id).join() ?? "";
  // 화면에 그리기 전에 자리를 맞춰, 탭을 누를 때 글이 튀어 보이지 않게 한다.
  useLayoutEffect(() => {
    if (!data || shown.current === job) return;
    const first = shown.current === undefined, items = data.items.filter((w) => w.job === job);
    shown.current = job;
    // 탭을 열었을 때 아직 보지 않은 첫 소식을, 다 봤으면 마지막 소식을 보여준다.
    const at = items.findIndex((w) => w.unread);
    if (at && items.length > 1) document.getElementById(`news-${items.at(at)?.id}`)?.scrollIntoView({ block: "start" });
    else if (!first) window.scrollTo(0, 0);
  }, [data, job]);
  useEffect(() => {
    if (news) api("POST", "welfare/read", { job }).then(() => { reload(); refresh(); }, () => {}); // 실패하면 다음에 열 때 다시 적는다
  }, [news, job, refresh, reload]);
  if (!data) return <Loading error={error} reload={reload} />;
  const items = data.items.filter((w) => w.job === job), tab = TABS.find((t) => t.job === job)!;
  return (
    <div className="page grow text-[1.2rem]">
      {/* 제목과 안내 문구는 보이지 않게 했다(사용자가 2026-12-31에 요청). 제목은 화면을 읽어 주는 기능에만 남긴다. */}
      <h1 className="sr-only">{tab.name}</h1>
      {/* 소식을 내려 보는 동안에도 다른 탭으로 갈 수 있게 위에 붙여 둔다. 맨 위 여백을 없애(-mt-6) 탭을 눌러도 늘 같은 자리에 있다. */}
      {/* PC에서 소식이 적은 탭을 열 때 스크롤바가 사라져 화면이 옆으로 밀리지 않게 한다. 좁은 화면에서는 글 폭이 줄어들므로 쓰지 않는다. */}
      <style>{"@media (min-width: 600px) { html { scrollbar-gutter: stable; } }"}</style>
      <div role="group" aria-label="소식 종류" className="sticky top-0 z-[5] -mx-5 -mt-6 grid grid-cols-2 gap-3 bg-cream px-5 py-3">
        {TABS.map((t) => {
          const count = t.job === job ? 0 : data.items.filter((w) => w.unread && w.job === t.job).length; // 열어 둔 탭은 바로 읽은 것이 된다
          return (
            <button key={t.label} type="button" className={`btn big flex-wrap gap-y-0! px-2! ${t.job === job ? "main" : "line"}`} aria-pressed={t.job === job} onClick={() => setJob(t.job)}>
              {t.label}
              {count ? <span className="min-w-9 rounded-full bg-coral px-2 text-[1.2rem] leading-snug text-white">{count}<span className="sr-only">개의 새 소식</span></span> : null}
            </button>
          );
        })}
      </div>
      {items.length ? null : <p className="text-soft">{tab.none}</p>}
      <ol className="flex flex-col gap-6">
        {items.map((w, i) => (
          <Fragment key={w.id}>
            {i && letterDay(items[i - 1].at) === letterDay(w.at) ? null : <li className="self-center rounded-full bg-butter px-4 text-[1.15rem] text-umber">{letterDay(w.at)}</li>}
            <li id={`news-${w.id}`} className="flex scroll-mt-24 flex-col gap-2">
              <div className="flex items-center gap-2"><WelfareFace className="size-12" /><b>{tab.name}</b></div>
              <article className="flex flex-col gap-3 rounded-3xl rounded-tl-sm bg-white shadow-[0_2px_10px_rgb(84_80_69/.08)] px-4 py-4">
                {/* 내용을 두 줄 안으로 요약한 제목이다(lib/welfare-titles.ts). */}
                <h2 className="text-[min(calc(1.2rem+6.7px),9vw)]! leading-snug">{w.title}</h2>
                <a className="btn main big" href={w.url} target="_blank" rel="noreferrer">자세한 내용 보기</a>
                {w.tel ? <a className="btn line" href={`tel:${w.tel}`}>{w.telName} <span className="whitespace-nowrap">{w.tel}</span></a> : null}
                <p className="text-[max(19px,.95rem)] text-soft">출처: {w.source}<br />{w.checked}에 확인</p>
              </article>
            </li>
          </Fragment>
        ))}
      </ol>
    </div>
  );
}
