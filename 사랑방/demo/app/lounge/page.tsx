"use client";
import Link from "next/link";
import Composer from "@/components/composer";
import { Befriend } from "@/components/greet";
import { useMe } from "@/components/shell";
import { api, Loading, Name, Said, useApi, type PostView } from "@/components/ui";

export default function Lounge() {
  const { me } = useMe();
  const { data, error, reload } = useApi<{ posts: PostView[] }>("posts", 5000);
  if (!data) return <Loading error={error} reload={reload} />;
  return (
    <div className="page">
      <h1>고민방</h1>
      {me.admin ? null : (
        <section className="flex flex-col gap-3">
          <p>요즘 어떤 고민이 있으세요? 가족 이름이나 사는 곳은 빼고 말씀해 주세요.</p>
          <Composer dictate tidy record={false} audience="사랑방 회원들이 보고 들을 수 있어요." action="고민 올리기" onSend={async (p) => { await api("POST", "posts", p); await reload(); }} />
        </section>
      )}
      <section>
        <h2>이웃들의 고민</h2>
        {data.posts.map((p) => (
          <article key={p.id} className="item">
            <Name who={p.author} at={p.at} />
            <Said text={p.text} voice={p.voice} />
            <Link className="btn line" href={`/posts/${p.id}`}>{p.author.id === me.id ? "내 고민 보기" : "답하기"} · 답장 {p.replies}개</Link>
            <Befriend who={p.author} tie={p.tie} onDone={reload} />
          </article>
        ))}
        {data.posts.length ? null : <p className="pt-2 text-soft">아직 올라온 고민이 없어요. 첫 고민을 들려주세요.</p>}
      </section>
    </div>
  );
}
