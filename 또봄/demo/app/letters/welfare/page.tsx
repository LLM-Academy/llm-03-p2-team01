"use client";
import { Fragment, useEffect, useRef } from "react";
import { useMe } from "@/components/shell";
import { api, letterDay, Loading, useApi } from "@/components/ui";
import { Spring, SPRING } from "@/components/sealed";
import WelfareFace from "@/components/welfare-face";
import type { News } from "@/lib/welfare";

type Item = News & { at: number; unread: boolean };

// 복지 소식 알리미의 대화방. 소식은 봉투 없이 제목만 바로 보이고, 자세한 내용은 링크에서 본다. 답장이나 말하기는 없다.
export default function WelfareRoom() {
  const { refresh } = useMe();
  const { data, error, reload } = useApi<{ items: Item[] }>("welfare", 5000);
  const shown = useRef(false);
  const news = data?.items.filter((w) => w.unread).map((w) => w.id).join() ?? "";
  useEffect(() => {
    if (!data || shown.current) return;
    shown.current = true;
    // 처음 들어왔을 때 아직 보지 않은 첫 소식을, 다 봤으면 마지막 소식을 보여준다.
    const at = data.items.findIndex((w) => w.unread);
    if (at) document.getElementById(`news-${data.items.at(at)?.id}`)?.scrollIntoView({ block: "start" });
  }, [data]);
  useEffect(() => {
    if (news) api("POST", "welfare/read", {}).then(refresh, () => {}); // 실패하면 다음에 들어올 때 다시 적는다
  }, [news, refresh]);
  if (!data) return <Loading error={error} reload={reload} />;
  return (
    <div className={`page grow pb-12! text-[1.2rem] ${SPRING}`}>
      <Spring plain />
      <h1 className="text-[1.7rem]!">복지 소식 알리미</h1>
      <p className="text-soft">소식만 전해 드리는 곳이라 답장은 할 수 없어요. 조건이 바뀔 수 있으니 가시기 전에 전화로 물어보세요.</p>
      {data.items.length ? null : <p className="text-soft">아직 온 소식이 없어요.</p>}
      <ol className="flex flex-col gap-6">
        {data.items.map((w, i) => (
          <Fragment key={w.id}>
            {i && letterDay(data.items[i - 1].at) === letterDay(w.at) ? null : <li className="self-center rounded-full bg-butter px-4 text-[1.15rem] text-umber">{letterDay(w.at)}</li>}
            <li id={`news-${w.id}`} className="flex scroll-mt-24 flex-col gap-2">
              <div className="flex items-center gap-2"><WelfareFace className="size-12" /><b>복지 소식 알리미</b></div>
              <article className="flex flex-col gap-3 [&_.btn]:text-[calc(1.2rem-1px)] [&_.btn]:leading-snug rounded-2xl rounded-tl-sm border border-line bg-white px-4 py-4">
                {/* 내용을 두 줄 안으로 요약한 제목이다(lib/welfare-titles.ts). */}
                <h2 className="text-[min(calc(1.2rem+6.7px),9vw)]! leading-snug">{w.title}</h2>
                <a className="btn main" href={w.url} target="_blank" rel="noreferrer">자세한 내용 보기</a>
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
