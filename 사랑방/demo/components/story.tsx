import Link from "next/link";
import { ROOMS } from "@/lib/options";
import type { Last } from "@/lib/room";
import { Name, PostPhoto, Said, type Person, type PostView } from "./ui";

const day = new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric", timeZone: "Asia/Seoul" });

// 누르면 그 사람이 올린 글과 친구 요청이 있는 화면으로 간다. 떠난 이웃과 운영자는 그 화면이 없다.
export const PersonLink = ({ who, at, me }: { who: Person; at?: number; me: number }) => who.id && !who.admin ? (
  <Link href={`/people/${who.id}`} className="flex flex-wrap items-center justify-between gap-2" aria-label={who.id === me ? "내가 올린 글 모아 보기" : `${who.nick} 님이 올린 글과 친구 요청`}>
    <Name who={who} at={at} />
    <span className="rounded-full border-2 border-wheat bg-butter px-3 py-1 text-[.95rem] font-bold text-umber">글 모아 보기</span>
  </Link>
) : <Name who={who} at={at} />;

// 취미 이야기방의 글 한 장. 글이 먼저 보이도록 버튼은 답하기 하나만 둔다. 가장 최근 답장을 한 개 미리 보여준다. named: 글쓴이의 이름을 함께 보여준다.
export const Story = ({ post: p, me, named = false }: { post: PostView & { last: Last }; me: number; named?: boolean }) => (
  <article className="item">
    {named ? <PersonLink who={p.author} me={me} /> : null}
    <PostPhoto post={p} />
    <div className="flex flex-col gap-2 text-[1.2rem] leading-normal font-bold text-ink"><Said text={p.text} voice={p.voice} read={false} /></div>
    <p className="text-[.95rem] text-soft">{[p.room ? ROOMS[p.room] : "", p.prompt, day.format(p.at)].filter(Boolean).join(" · ")}</p>
    {p.last ? <div className="rounded-2xl bg-butter px-4 py-2"><p className="line-clamp-3 leading-snug"><b>{p.last.mine ? "내 답장" : `${p.last.nick} 님`}</b> {p.last.text ?? "목소리로 답했어요."}</p></div> : null}
    <Link className="btn line" href={`/posts/${p.id}`}>{p.author.id === me ? "내 이야기 보기" : "답하기"} · 답장 {p.replies}개</Link>
  </article>
);
