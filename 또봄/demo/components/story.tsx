import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Cheers, TOOL } from "./cheers";
import { AddNeighbor } from "./greet";
import { useDraft } from "./shell";
import { api, Confirm, House, Listen, PostPhoto, Problem, Said, useAction, useBackClose, WIDE, type Person, type PostView } from "./ui";

const day = new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric", timeZone: "Asia/Seoul" });

// 누르면 그 사람이 올린 글을 모아 보는 화면으로 간다. 떠난 이웃과 운영자는 그 화면이 없다. 내 글에만 옆에 버튼 모양을 붙이고, 이웃의 글에는 그 자리에 친구 요청을 둔다.
const See = () => <span className="inline-flex min-h-(--tall) w-min min-w-(--tall) shrink-0 items-center justify-center rounded-2xl border-2 border-wheat bg-white px-1 text-center leading-tight font-bold text-umber">내 글 보기</span>;
const about = (who: Person, me: number) => who.id === me ? "내가 올린 글 모아 보기" : `${who.nick} 님이 올린 글과 친구 요청`;

// 긴 이야기는 세 줄까지만 보이고, 더보기를 누르면 그 자리에서 나머지가 열린다. 줄 수는 화면 폭과 글자 크기에 따라 달라 그려진 높이로 잰다.
function Body({ text }: { text: string }) {
  const [more, setMore] = useState(false);
  const [long, setLong] = useState(false);
  const box = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el || more) return;
    const seen = new ResizeObserver(() => setLong(el.scrollHeight > el.clientHeight + 2));
    seen.observe(el);
    return () => seen.disconnect();
  }, [text, more]);
  return (
    <>
      <p ref={box} className={`whitespace-pre-line ${more ? "" : "line-clamp-3"}`}>{text}</p>
      {long ? <button type="button" className="btn line self-start text-[1rem]" aria-expanded={more} onClick={() => setMore(!more)}>{more ? "접기" : "더보기"}</button> : null}
    </>
  );
}

// 내 이야기를 그 자리에서 고치는 칸. 댓글 고치기와 같은 모양이다.
function Edit({ text: old, onSave, onCancel }: { text: string; onSave: (text: string) => Promise<unknown>; onCancel: () => void }) {
  const [text, setText] = useState(old);
  const { busy, error, act } = useAction();
  useDraft(text !== old);
  return (
    <div className="flex flex-col gap-3">
      <textarea className="field" rows={5} maxLength={500} aria-label="이야기 고치기" autoFocus value={text} onChange={(e) => setText(e.target.value)} />
      <div className="flex flex-wrap gap-3">
        <button className="btn main" disabled={busy || !text.trim()} onClick={() => act(() => onSave(text))}>저장하기</button>
        <button className="btn line" disabled={busy} onClick={onCancel}>취소</button>
      </div>
      <Problem text={error} />
    </div>
  );
}

// 글을 읽어 주는 버튼. 친구 요청 오른쪽에 둔다(사용자가 2026-12-31에 요청). 이야기방의 글은 AI에 보내지 않으므로 편지처럼 기기 음성으로 읽는다. 목소리로 올린 글에는 듣기 버튼이 따로 있다.
const Read = ({ text }: { text: string | null }) => text ? <div className="contents [&>button]:min-w-(--tall) [&>button]:shrink-0 [&>button]:border-2 [&>button]:border-wheat [&>button]:bg-white [&>p]:w-full"><Listen personal speaker label="듣기" text={text} /></div> : null;

// 방금 올린 글은 몇 분 전인지, 하루가 지난 글은 날짜로 보여준다.
const ago = (at: number) => {
  const m = Math.max(0, Math.floor((Date.now() - at) / 60000));
  return m < 1 ? "방금 전" : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : day.format(at);
};

// 이야기방의 글 하나. 카드로 띄우지 않고 화면 폭을 채운 줄로 이어지며, 글 사이는 선 없이 띄워서 나눈다(목록은 LIST로 감싼다). 위에서부터 누가 언제, 글, 사진, 누르는 버튼(꽃, 댓글) 순서다. 댓글을 누르면 바로 쓰는 화면으로 간다. 글만 따로 여는 화면은 없다. named: 글쓴이의 이름을 함께 보여준다. 이름 없이 모아 보는 화면(내 글 보기)에서는 내 글에 수정하기와 삭제하기를 나란히 둔다(사용자가 2026-12-31에 요청).
export const LIST = "-mx-5 flex flex-col gap-3 *:bg-white";
export function Story({ post: p, me, onDone, named = false }: { post: PostView; me: number; onDone: () => Promise<unknown>; named?: boolean }) {
  const mine = p.author.id === me;
  const when = ago(p.at);
  const [edit, setEdit] = useState(false);
  const [fixed, setFixed] = useState(false); // 방금 고쳤는지
  const closeEdit = useBackClose(edit, () => setEdit(false));
  const erase = async () => { await api("DELETE", `posts/${p.id}`); await onDone(); };
  const who = <><House who={p.author} size={52} /><span className="min-w-0 flex-1"><span className="block text-[1.15rem] leading-snug font-extrabold">{p.author.nick}{p.author.admin ? "" : " 님"}</span><span className="block leading-snug text-soft">{when}</span></span></>;
  return (
    <article className="flex flex-col gap-3 px-5 py-4">
      {!named ? <p className="text-soft">{when}</p> : p.author.id && !p.author.admin ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link href={`/people/${p.author.id}`} className="flex min-w-[min(6.5rem,100%)] flex-1 flex-wrap items-center justify-between gap-2" aria-label={about(p.author, me)}><span className="flex min-w-[min(6.5rem,100%)] flex-1 items-center gap-2.5">{who}</span>{mine ? <See /> : null}</Link>
          {mine ? null : <AddNeighbor who={p.author} tie={p.tie} onDone={onDone} />}
          <Read text={p.text} />
        </div>
      ) : <div className="flex flex-wrap items-center gap-2.5">{who}<Read text={p.text} /></div>}
      {p.prompt ? <p className="text-soft">이야깃거리 · {p.prompt}</p> : null}
      <div className="flex flex-col gap-2 text-[1.25rem] leading-normal text-ink">
        {p.text && edit ? <Edit text={p.text} onCancel={closeEdit} onSave={async (text) => { await api("PATCH", `posts/${p.id}`, { text }); await onDone(); closeEdit(); setFixed(true); }} />
          : p.text ? <Body text={p.text} /> : null}
        {fixed && !edit ? <p role="status" className="text-[1rem] font-bold text-umber">이야기를 고쳤어요.</p> : null}
        <Said text={null} voice={p.voice} read={false} />
      </div>
      <PostPhoto post={p} />
      <div className="flex flex-col gap-2">
        <Cheers post={p} onDone={onDone}>
          {/* 뒤로를 누르면 이 목록으로 돌아온다 */}
          <Link href={`/posts/${p.id}`} className={TOOL}>
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[1.4rem] shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4c5 0 9 3.6 9 8s-4 8-9 8c-1.5 0-3-.3-4.300-.9L3 20l1.400-3.700A7.300 7.300 0 0 1 3 12c0-4.400 4-8 9-8Z" /><path d="M8 12h.01M12 12h.01M16 12h.01" /></svg>
            댓글{p.replies ? ` ${p.replies}` : ""}
          </Link>
        </Cheers>
      </div>
      {!mine || edit ? null : named ? <Confirm label="이 이야기 지우기" ask="지우면 되돌릴 수 없어요. 지울까요?" yes="지울게요" onYes={erase} /> : (
        <div className={WIDE}>
          {p.text ? <button className="btn" onClick={() => { setFixed(false); setEdit(true); }}>수정하기</button> : null}
          <Confirm label="삭제하기" ask="삭제하면 되돌릴 수 없어요. 삭제할까요?" yes="삭제할게요" onYes={erase} />
        </div>
      )}
    </article>
  );
}
