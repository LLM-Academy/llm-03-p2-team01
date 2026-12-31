"use client";
import Link from "next/link";
import { useState } from "react";
import { useMe } from "@/components/shell";
import { api, Confirm, Listen, Loading, Problem, useAction, useApi, useBackClose } from "@/components/ui";

type Page = { text: string; shared: boolean; sample: boolean };

const Sheet = ({ page }: { page: Page }) => (
  <article className="card">
    <Listen text={page.text} />
    <p className="text-[1.1rem] leading-relaxed whitespace-pre-line">{page.text}</p>
    {page.sample ? <p className="text-soft">시연용 가상 이야기예요.</p> : null}
  </article>
);

// 어떤 생각을 가지고 살아오셨는지 봄이에게 하신 말씀으로 정리한 글이 바로 나온다. 하단 메뉴로 나간다.
// 지우기와 자녀에게 보여주기는 맨 아래 버튼 안에 둔다.
export default function Book() {
  const { me, real } = useMe();
  const { data, error, reload } = useApi<{ page: Page | null; to: string | null }>("book");
  const { busy, error: problem, act } = useAction();
  const [view, setView] = useState<"manage" | "child" | null>(null);
  const close = useBackClose(view !== null, () => setView(null));
  if (me.admin) return <div className="page"><h1>나의 인생 이야기</h1><p>회원 계정에서 쓸 수 있어요.</p></div>;
  if (!data) return <Loading error={error} reload={reload} />;
  const { page, to } = data; // to는 일주일마다 이 글을 받는 자녀다
  if (page && view === "child") return (
    <div className="page">
      <p className="rounded-2xl bg-honey p-4 font-bold text-umber">미리보기예요. 시연이라 실제로 보내지 않아요.</p>
      <h1>{me.nick} 님의 인생 이야기</h1>
      {page.shared || to ? <Sheet page={page} /> : <p>아직 자녀에게 보여주기를 고르지 않으셨어요.</p>}
    </div>
  );
  if (page && view === "manage") return (
    <div className="page">
      <h1>{real ? "지우기" : "지우기·자녀에게 보여주기"}</h1>
      {/* 자녀에게 전하는 방법이 아직 없어 실제 사용자에게는 보이지 않는다 */}
      {real ? null : <section aria-label="자녀에게 보여주기" className="card">
        {to ? (
          <>
            <p role="status" className="font-bold">일주일마다 {to}에게 보내고 있어요.</p>
            <Link href="/care" className="btn line">자녀 안부 알림에서 바꾸기</Link>
          </>
        ) : (
        <>
        <p role="status" className="font-bold">{page.shared ? "자녀에게 보여주기로 고르셨어요." : "지금은 나만 볼 수 있어요."}</p>
        <button className={`btn ${page.shared ? "line" : "main"}`} disabled={busy} onClick={() => act(async () => { await api("PATCH", "book", { shared: !page.shared }); await reload(); })}>{page.shared ? "나만 볼게요" : "자녀에게 보여줄게요"}</button>
        </>
        )}
        <button className="btn line" onClick={() => setView("child")}>자녀가 볼 화면 미리보기</button>
        <Problem text={problem} />
      </section>}
      <Confirm label="인생 이야기 지우기" ask="지금까지 정리한 글이 모두 지워지고 되돌릴 수 없어요. 지울까요?" yes="지울게요" leaves onYes={async () => { await api("DELETE", "book"); await reload(); close(); }} />
    </div>
  );
  return (
    <div className="page">
      <h1>나의 인생 이야기</h1>
      {page ? (
        <>
          <Sheet page={page} />
          <button className="btn plain" onClick={() => { window.scrollTo(0, 0); setView("manage"); }}>{real ? "지우기" : "지우기·자녀에게 보여주기"}</button>
        </>
      ) : <p className="card">아직 정리한 이야기가 없어요. 홈에서 ‘봄이와 이야기하기’를 눌러 살아오면서 하신 생각을 들려주시면 저절로 여기에 정리해 드려요.</p>}
    </div>
  );
}
