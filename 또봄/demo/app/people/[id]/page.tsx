"use client";
import { useParams } from "next/navigation";
import { Befriend } from "@/components/greet";
import { useMe } from "@/components/shell";
import { LIST, Story } from "@/components/story";
import type { Last } from "@/lib/room";
import { House, Loading, useApi, type PostView } from "@/components/ui";

type Data = { id: number; nick: string; photo: number | null; mine: boolean; about: string[]; tie: PostView["tie"]; posts: (PostView & { last: Last })[] };

// 이야기방에서 이름을 누르면 오는 화면. 친구 요청을 맨 위에 두고, 그 아래에 이때까지 올린 글을 보여준다.
export default function People() {
  const { id } = useParams<{ id: string }>();
  const { me } = useMe();
  const { data, error, reload } = useApi<Data>(`people/${id}`);
  if (!data) return <Loading error={error} reload={reload} />;
  const who = { id: data.id, nick: data.nick, admin: false, photo: data.photo };
  return (
    <div className="page gap-4!">
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <House who={who} size={72} />
          <div className="min-w-[min(9rem,100%)] flex-1"><h1>{data.nick} 님</h1>{data.about.length ? <p className="leading-snug text-soft">{data.about.join(" · ")}</p> : null}</div>
        </div>
        {data.mine || me.admin ? null : <div className="flex flex-col [&>button.btn]:border-bark [&>button.btn]:bg-sun [&>button.btn]:text-ink [&>button.btn]:text-[max(19px,min(1.2rem,8vw))]"><Befriend who={who} tie={data.tie} onDone={reload} /></div>}
      </section>
      <section>
        <h2>{data.mine ? "내가 올린 글" : "올린 글"} {data.posts.length}개</h2>
        {data.posts.length ? <div className={`mt-3 ${LIST}`}>{data.posts.map((p) => <Story key={p.id} post={p} me={me.id} onDone={reload} />)}</div> : <p className="pt-3 text-soft">아직 올린 글이 없어요.</p>}
      </section>
    </div>
  );
}
