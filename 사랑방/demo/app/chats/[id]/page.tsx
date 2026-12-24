"use client";
import { useParams, useRouter } from "next/navigation";
import Composer from "@/components/composer";
import { api, Confirm, Loading, Name, Safety, Said, useApi, type Person, type Voice } from "@/components/ui";

type Chat = { user: Person; messages: { id: number; mine: boolean; text: string | null; voice: Voice; at: number }[] };
export default function ChatPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data, error, reload } = useApi<Chat>(`chats/${id}`, 3000);
  if (!data || error) return <Loading error={error} reload={reload} />;
  const last = data.messages.findLast((m) => !m.mine);
  return (
    <div className="page">
      <Name who={data.user} />
      <p className="text-soft">두 분만 볼 수 있는 대화예요. 돈이나 인증번호를 달라고 하면 신고해 주세요.</p>
      <ol className="flex flex-col gap-4">
        {data.messages.map((m) => (
          <li key={m.id} className={`flex max-w-[88%] flex-col gap-3 rounded-3xl p-4 ${m.mine ? "self-end bg-bark text-white" : "self-start bg-white"}`}><span className="sr-only">{m.mine ? "나" : data.user.nick}</span><Said text={m.text} voice={m.voice} /></li>
        ))}
      </ol>
      <Composer dictate tidy="chat" audience={`${data.user.nick} 님만 볼 수 있어요.`} action="보내기" onSend={async (p) => { await api("POST", `chats/${id}/messages`, p); await reload(); }} />
      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
        <Safety who={data.user} kind={last ? "message" : undefined} target={last?.id} onBlocked={() => router.push("/chats")} />
        <Confirm label="친구 그만두기" ask="더는 서로 이야기를 보낼 수 없어요. 그만둘까요?" yes="그만둘게요" onYes={async () => { await api("PATCH", `connections/${id}`, { action: "remove" }); router.push("/friends"); }} leaves />
      </div>
    </div>
  );
}
