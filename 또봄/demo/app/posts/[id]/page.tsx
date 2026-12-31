"use client";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import Composer from "@/components/composer";
import { useMe } from "@/components/shell";
import { api, Confirm, Listen, Loading, Problem, Safety, useAction, useApi, type Person, type PostView, type Voice, useBackClose } from "@/components/ui";

type Reply = { id: number; author: Person; to: Person; text: string | null; voice: Voice };
const nick = (p: Person) => `${p.nick}${p.admin ? "" : " 님"}`;

// 내 댓글을 그 자리에서 고치는 칸
function Edit({ text: old, onSave, onCancel }: { text: string; onSave: (text: string) => Promise<unknown>; onCancel: () => void }) {
  const [text, setText] = useState(old);
  const { busy, error, act } = useAction();
  return (
    <div className="flex flex-col gap-3">
      <textarea className="field" rows={3} maxLength={500} aria-label="댓글 고치기" autoFocus value={text} onChange={(e) => setText(e.target.value)} />
      <div className="flex flex-wrap gap-3">
        <button className="btn main" disabled={busy || !text.trim()} onClick={() => act(() => onSave(text))}>저장하기</button>
        <button className="btn line" disabled={busy} onClick={onCancel}>취소</button>
      </div>
      <Problem text={error} />
    </div>
  );
}

// 댓글 화면. 이야기방에서 댓글을 누르거나 내 소식에서 답장을 보러 오면 열린다. 글은 목록에서 읽으므로 여기서는 보여주지 않는다.
// 맨 위에 쓰는 칸, 그 아래에 댓글이 새것부터 이어진다. '뒤로' 없이 하단 메뉴나 휴대폰 뒤로 가기로 나간다.
// 댓글 하나를 골라 답할 때만 누구의 어떤 댓글인지 보여준다.
export default function PostComments() {
  const { id } = useParams<{ id: string }>();
  const { me } = useMe();
  const router = useRouter();
  const { data, error, reload } = useApi<PostView & { list: Reply[] }>(`posts/${id}`, 5000);
  const [to, setTo] = useState<Reply>(); // 답하려고 고른 댓글
  const [done, setDone] = useState(false);
  const [edit, setEdit] = useState<number>(); // 고치고 있는 내 댓글
  const [fixed, setFixed] = useState<number>(); // 방금 고친 내 댓글
  const closeEdit = useBackClose(!!edit, () => setEdit(undefined));
  const cancel = useBackClose(!!to, () => setTo(undefined));
  if (!data || error) return <Loading error={error} reload={reload} />;
  const mine = data.author.id === me.id;
  const target = to?.author ?? (mine ? undefined : data.author);
  return (
    <div className={`page grow gap-3! pb-4! ${to ? "pt-1!" : "pt-4!"}`}>
      <h1 className={to ? "text-[1.2rem]!" : "sr-only"}>{target ? `${nick(target)}${target.admin ? "에게" : "께"} 답하기` : "내 이야기에 달린 댓글"}</h1>
      {/* 낮은 화면에서는 쓰는 동안 받은 글을 감춰 쓰는 칸이 모두 보이게 한다 */}
      {to ? <blockquote className="flex flex-wrap items-center justify-between gap-x-3 rounded-2xl bg-butter px-4 py-1.5 leading-snug [@media(max-height:780px)]:[.page:has(textarea)_&]:hidden">
        <div className="min-w-0"><b className="block text-[.95rem] text-umber">{nick(to.author)}의 댓글</b>
        {to.text ? <span className="line-clamp-2 [@media(max-height:780px)]:line-clamp-1">{to.text}</span> : null}</div>
        {to.voice ? <Listen voice={to.voice} label="목소리 듣기" /> : null}
      </blockquote> : null}
      {target ? <Composer side pin audience="또봄 회원들이 볼 수 있어요." action="댓글 올리기" onSend={async (p) => { await api("POST", `posts/${id}/replies`, { ...p, toReply: to?.id }); await reload(); if (to) cancel(); setDone(true); scrollTo(0, 0); }} /> : null}
      {done ? <p role="status" className="rounded-2xl bg-honey px-4 py-3 font-bold text-umber">댓글을 올렸어요.</p> : null}
      <section aria-label="댓글">
        <h2 className="text-[1.05rem]!">{data.list.length ? `댓글 ${data.list.length}개` : mine ? "이웃의 댓글을 기다리고 있어요." : "아직 댓글이 없어요. 첫 댓글을 남겨 보세요."}</h2>
        <ul className="mt-2 flex flex-col gap-2">
          {data.list.toReversed().map((r) => {
            const own = r.author.id === me.id;
            return (
              <li key={r.id} className="flex flex-col gap-1 rounded-3xl bg-white px-5 py-3 leading-snug shadow-[0_2px_10px_rgb(84_80_69/.08)]">
                <b>{own ? "내 댓글" : nick(r.author)}{r.to.id !== data.author.id ? <span className="font-normal text-soft"> · {r.to.id === me.id ? "나" : nick(r.to)}에게</span> : null}</b>
                {own && r.text && edit === r.id ? <Edit text={r.text} onCancel={closeEdit} onSave={async (text) => { await api("PATCH", `replies/${r.id}`, { text }); await reload(); closeEdit(); setFixed(r.id); }} />
                  : r.text ? <p className="whitespace-pre-line">{r.text}</p> : null}
                {fixed === r.id && edit !== r.id ? <p role="status" className="font-bold text-umber">댓글을 고쳤어요.</p> : null}
                {r.voice ? <Listen voice={r.voice} label="목소리 듣기" /> : null}
                {own && edit === r.id ? null : <div className="flex flex-wrap items-center gap-3">
                  {own ? (
                    <>
                      {r.text && !edit ? <button className="btn line" onClick={() => { setDone(false); setFixed(undefined); setEdit(r.id); }}>수정하기</button> : null}
                      <Confirm label="지우기" ask="이 댓글을 지울까요?" yes="지울게요" onYes={async () => { await api("DELETE", `replies/${r.id}`); await reload(); }} />
                    </>
                  ) : (
                    <>
                      <button className="btn line" onClick={() => { setDone(false); setTo(r); scrollTo(0, 0); }}>답하기</button>
                      <Safety who={r.author} kind="reply" target={r.id} onBlocked={reload} />
                    </>
                  )}
                </div>}
              </li>
            );
          })}
        </ul>
      </section>
      {mine ? null : <Safety who={data.author} kind="post" target={data.id} label="이 이야기 신고·차단" onBlocked={() => router.push("/memory")} />}
    </div>
  );
}
