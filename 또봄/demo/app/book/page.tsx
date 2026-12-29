"use client";
import { useState } from "react";
import { useBack, useMe } from "@/components/shell";
import { api, Confirm, Listen, Loading, Problem, useAction, useApi } from "@/components/ui";

type Page = { id: number; title: string; text: string; shared: boolean; sample: boolean; at: number };
const day = new Intl.DateTimeFormat("ko-KR", { dateStyle: "long", timeZone: "Asia/Seoul" });

const Sheet = ({ page }: { page: Page }) => (
  <>
    <h2 className="break-keep">{page.title}</h2>
    <p>{page.text}</p>
    <p className="text-soft">{day.format(page.at)}에 남긴 이야기{page.sample ? " · 시연용 가상 이야기" : ""}</p>
    <Listen text={`${page.title}. ${page.text}`} />
  </>
);

// 봄이에게 들려준 살아온 이야기 가운데 본인이 남긴 것만 모은다. 자녀에게 보여줄 이야기도 한 쪽씩 본인이 고른다.
export default function Book() {
  const { me } = useMe();
  const { data, error, reload } = useApi<Page[]>("book");
  const { busy, error: problem, act } = useAction();
  const [view, setView] = useState<number | "child" | null>(null);
  const close = useBack(view !== null, () => setView(null));
  if (me.admin) return <div className="page"><h1>내 이야기책</h1><p>회원 계정에서 쓸 수 있어요.</p></div>;
  if (!data) return <Loading error={error} reload={reload} />;
  const page = data.find((p) => p.id === view);
  if (view === "child") {
    const shown = data.filter((p) => p.shared);
    return (
      <div className="page">
        <p className="rounded-2xl bg-honey p-4 font-bold text-umber">미리보기예요. 자녀에게 실제로 보내지 않아요.</p>
        <h1>{me.nick} 님의 이야기책</h1>
        {shown.length ? shown.map((p) => <article key={p.id} className="card"><Sheet page={p} /></article>) : <p>아직 자녀에게 보여줄 이야기를 고르지 않으셨어요.</p>}
      </div>
    );
  }
  if (page) return (
    <div className="page">
      <h1 className="sr-only">내 이야기책</h1>
      <article className="card"><Sheet page={page} /></article>
      <section aria-label="자녀에게 보여주기" className="card">
        <p role="status" className="font-bold">{page.shared ? "자녀에게 보여줄 이야기로 고르셨어요." : "지금은 나만 볼 수 있어요."}</p>
        <button className={`btn ${page.shared ? "line" : "main"}`} disabled={busy} onClick={() => act(async () => { await api("PATCH", `book/${page.id}`, { shared: !page.shared }); await reload(); })}>{page.shared ? "나만 볼게요" : "자녀에게 보여줄게요"}</button>
        <Problem text={problem} />
      </section>
      <Confirm label="이 이야기 지우기" ask="지우면 되돌릴 수 없어요. 이 이야기를 지울까요?" yes="지울게요" leaves onYes={async () => { await api("DELETE", `book/${page.id}`); await reload(); close(); }} />
    </div>
  );
  return (
    <div className="page">
      <h1>내 이야기책</h1>
      <p>봄이에게 들려주신 살아온 이야기를 모은 책이에요. 직접 남기신 이야기만 있어요.</p>
      {data.length ? (
        <ul className="flex flex-col gap-4">{data.map((p) => (
          <li key={p.id}>
            <button className="btn line w-full flex-col items-start! gap-0! bg-white! py-4! text-left!" onClick={() => setView(p.id)}>
              <span className="text-[1.2rem] break-keep">{p.title}</span>
              <span className="font-normal text-soft">{p.shared ? "자녀에게 보여줘요" : "나만 봐요"}{p.sample ? " · 가상 이야기" : ""}</span>
            </button>
          </li>
        ))}</ul>
      ) : <p className="card">아직 남긴 이야기가 없어요. 홈에서 ‘봄이와 이야기하기’를 눌러 옛날이야기를 들려주세요.</p>}
      {data.length ? <button className="btn main" onClick={() => setView("child")}>자녀가 볼 화면 미리보기</button> : null}
    </div>
  );
}
