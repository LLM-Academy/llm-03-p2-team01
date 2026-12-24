"use client";
import Link from "next/link";
import type { BuddyId } from "@/lib/options";
import Buddy from "./buddy";
import { useMe } from "./shell";

export default function BuddyPick({ title, items }: { title: string; items: { href: string; face: BuddyId; name: string; about?: string }[] }) {
  const { me } = useMe();
  if (me.admin) return <div className="page"><h1>AI와 이야기하기</h1><p>회원 계정에서 쓸 수 있어요.</p></div>;
  return (
    <div className="page grow gap-3! pt-0! pb-3!">
      <div>
        <h1>{title}</h1>
        <p className="mt-2 text-soft">모두 사람이 아니라 AI예요.</p>
      </div>
      {items.map((x) => (
        <Link key={x.href} href={x.href} className={`flex min-w-0 items-center rounded-3xl bg-sun ${x.about ? "gap-3 px-3 py-2" : "gap-4 p-4"} text-ink shadow-[0_2px_10px_rgb(84_80_69/.08)] active:bg-gold`}>
          <Buddy id={x.face} className={`${x.about ? "w-[min(78px,30%)]" : "w-[min(150px,40%)]"} shrink-0`} />
          <span className="min-w-0 text-[max(19px,min(1.3rem,6.5vw))] leading-tight font-extrabold">{x.name}{x.about ? <span className="mt-1 block text-[max(19px,min(.95rem,5vw))] font-normal">{x.about}</span> : null}</span>
        </Link>
      ))}
    </div>
  );
}
