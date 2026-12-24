import { BUDDY, HELP } from "@/lib/options";
import Buddy from "./buddy";
import { Listen, type PostView } from "./ui";

export function HelpCard({ help }: { help: "109" | "119" }) {
  return (
    <section role="alert" className="flex flex-col gap-3 rounded-3xl bg-coral p-5 text-white">
      <h2>{HELP[help].title}</h2><p>{HELP[help].text}</p>
      <a className="btn bg-white text-coral" href={`tel:${help}`}>{HELP[help].call}</a>
    </section>
  );
}
// 고민방 글에 다는 방이의 댓글. 이웃의 답장과 섞이지 않게 따로 두고 AI라고 밝힌다.
export function BuddyNote({ note }: { note: NonNullable<PostView["buddy"]> }) {
  return (
    <article className="item bg-butter!">
      <div className="flex items-center gap-4"><Buddy className="size-14 shrink-0" /><div><p className="font-extrabold">{BUDDY.name}의 댓글</p><p className="text-[.95rem] text-soft">{note.ready ? "AI 캐릭터 · 미리 써 둔 인사예요" : "사람이 아니라 AI가 썼어요"}</p></div></div>
      <p>{note.text}</p>
      <Listen text={note.text} />
    </article>
  );
}
