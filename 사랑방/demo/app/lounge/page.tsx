"use client";
import Link from "next/link";
import { useState } from "react";
import Composer, { Mic } from "@/components/composer";
import { Befriend } from "@/components/greet";
import { useBack, useMe } from "@/components/shell";
import { BUDDY } from "@/lib/options";
import { api, Loading, Name, Said, useApi, type PostView } from "@/components/ui";

// 이웃의 답장이 없을 때 무안하지 않도록 "0개"라고 쓰지 않는다.
const count = (p: PostView) => (!p.replies && p.buddy ? `${BUDDY.name} 댓글 1개` : p.replies ? `답장 ${p.replies}개` : "");

// 회원이 직접 올린 고민을 모아 보여준다. 취미 이야기방과 같은 모양이며, 말하는 동안에는 말하기만 보여준다.
export default function Lounge() {
  const { me } = useMe();
  const { data, error, reload } = useApi<{ posts: PostView[] }>("posts", 5000);
  const [telling, setTelling] = useState(false);
  const show = (on: boolean) => { setTelling(on); scrollTo(0, 0); };
  useBack(telling, () => show(false));
  if (!data) return <Loading error={error} reload={reload} />;
  if (telling) return (
    <div className="page">
      <h1>내 고민 말하기</h1>
      <p>요즘 어떤 고민이 있으세요? 가족 이름이나 사는 곳은 빼고 말씀해 주세요.</p>
      <Composer auto dictate comment tidy record={false} audience="사랑방 회원들이 보고 들을 수 있어요." action="고민 올리기" onSend={async (p) => { await api("POST", "posts", p); await reload(); show(false); }} />
      <button className="btn plain" onClick={() => show(false)}>그만두기</button>
    </div>
  );
  return (
    <div className="page">
      <div className="flex flex-col gap-2"><h1>고민방</h1><p>혼자 앓지 마세요. 이웃과 고민을 나눠요.</p></div>
      {me.admin ? null : <button className="btn main big" onClick={() => show(true)}><Mic />내 고민 말하기</button>}
      <section className="-mt-3">
        {data.posts.map((p) => (
          <article key={p.id} className="item">
            <Name who={p.author} at={p.at} />
            <Said text={p.text} voice={p.voice} read={false} />
            <Link className="btn line" href={`/posts/${p.id}`}>{p.author.id === me.id ? "내 고민 보기" : "답하기"}{count(p) ? ` · ${count(p)}` : ""}</Link>
            <Befriend who={p.author} tie={p.tie} onDone={reload} />
          </article>
        ))}
        {data.posts.length ? null : <p className="pt-4 text-soft">아직 올라온 고민이 없어요. 첫 고민을 들려주세요.</p>}
      </section>
    </div>
  );
}
