"use client";
import { useState } from "react";
import { useBack, useMe } from "@/components/shell";
import { api, Confirm, Listen, Loading, Problem, useAction, useApi } from "@/components/ui";

type Page = { id: number; title: string; text: string; shared: boolean; sample: boolean; at: number };

// 남긴 순서대로 한 권처럼 이어서 보여준다.
const Pages = ({ pages }: { pages: Page[] }) => (
  <article className="card gap-6!">
    <Listen text={pages.map((p) => `${p.title}. ${p.text}`).join("\n")} label="처음부터 듣기" />
    {pages.map((p) => (
      <section key={p.id} className="flex flex-col gap-2 border-t border-line pt-5">
        <h2 className="break-keep">{p.title}</h2>
        <p>{p.text}</p>
        {p.sample ? <p className="text-soft">시연용 가상 이야기</p> : null}
      </section>
    ))}
  </article>
);

function Manage({ page, reload }: { page: Page; reload: () => Promise<unknown> }) {
  const { busy, error, act } = useAction();
  return (
    <section aria-label={page.title} className="card">
      <h2 className="break-keep">{page.title}</h2>
      <p role="status" className="font-bold">{page.shared ? "자녀에게 보여줄 이야기로 고르셨어요." : "지금은 나만 볼 수 있어요."}</p>
      <button className="btn line" disabled={busy} onClick={() => act(async () => { await api("PATCH", `book/${page.id}`, { shared: !page.shared }); await reload(); })}>{page.shared ? "나만 볼게요" : "자녀에게 보여줄게요"}</button>
      <Problem text={error} />
      <Confirm label="이 이야기 지우기" ask="지우면 되돌릴 수 없어요. 이 이야기를 지울까요?" yes="지울게요" onYes={async () => { await api("DELETE", `book/${page.id}`); await reload(); }} />
    </section>
  );
}

// 봄이와 나눈 이야기 가운데 본인이 남긴 것을 정리한 글로 바로 보여준다. 지우기와 자녀에게 보여주기는 맨 아래 버튼 안에 둔다.
export default function Book() {
  const { me } = useMe();
  const { data, error, reload } = useApi<Page[]>("book");
  const [view, setView] = useState<"manage" | "child" | null>(null);
  useBack(view !== null, () => setView(null));
  if (me.admin) return <div className="page"><h1>내 이야기책</h1><p>회원 계정에서 쓸 수 있어요.</p></div>;
  if (!data) return <Loading error={error} reload={reload} />;
  if (view === "child") {
    const shown = data.filter((p) => p.shared);
    return (
      <div className="page">
        <p className="rounded-2xl bg-honey p-4 font-bold text-umber">미리보기예요. 자녀에게 실제로 보내지 않아요.</p>
        <h1>{me.nick} 님의 이야기책</h1>
        {shown.length ? <Pages pages={shown} /> : <p>아직 자녀에게 보여줄 이야기를 고르지 않으셨어요.</p>}
      </div>
    );
  }
  if (view === "manage") return (
    <div className="page">
      <h1>지우기·자녀에게 보여주기</h1>
      {data.length ? data.map((p) => <Manage key={p.id} page={p} reload={reload} />) : <p>남은 이야기가 없어요.</p>}
      {data.length ? <button className="btn main" onClick={() => setView("child")}>자녀가 볼 화면 미리보기</button> : null}
    </div>
  );
  return (
    <div className="page">
      <h1>내 이야기책</h1>
      {data.length ? (
        <>
          <Pages pages={data} />
          <button className="btn plain" onClick={() => { window.scrollTo(0, 0); setView("manage"); }}>지우기·자녀에게 보여주기</button>
        </>
      ) : <p className="card">아직 남긴 이야기가 없어요. 홈에서 ‘봄이와 이야기하기’를 눌러 옛날이야기를 들려주시면 여기에 정리해 드려요.</p>}
    </div>
  );
}
