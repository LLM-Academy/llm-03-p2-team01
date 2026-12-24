"use client";
import Link from "next/link";
import { useRef, useState, type PointerEvent } from "react";
import Gate from "@/components/gate";
import Greet from "@/components/greet";
import Portrait, { drawn } from "@/components/portrait";
import { useMe } from "@/components/shell";
import { Loading, Safety, useApi, type Person } from "@/components/ui";

type Neighbor = Person & { same: string[]; photo: number | null; interests: string[]; age: string | null; gu: string | null };
const FAR = 90; // 이만큼 밀어야 넘어간다. 살짝 스친 것은 제자리로 돌아온다.

function Card({ who, more, onNext, onAsk }: { who: Neighbor; more: boolean; onNext: () => void; onAsk: () => void }) {
  const [x, setX] = useState(0);
  const [held, setHeld] = useState(false);
  const from = useRef<number | null>(null);
  const gone = useRef(false);
  const leave = (dir: 1 | -1) => {
    if (gone.current) return;
    gone.current = true;
    setHeld(false);
    setX(dir * 520);
    setTimeout(dir < 0 ? onNext : onAsk, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 200);
  };
  const down = (e: PointerEvent<HTMLElement>) => {
    if (gone.current || !e.isPrimary || e.button) return;
    from.current = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
    setHeld(true);
  };
  const up = (e: PointerEvent, cancel = false) => {
    if (from.current === null) return;
    const d = e.clientX - from.current;
    from.current = null;
    setHeld(false);
    if (cancel || Math.abs(d) < FAR) return setX(0);
    navigator.vibrate?.(15);
    leave(d < 0 ? -1 : 1);
  };
  const facts = [who.age, who.gu].filter(Boolean).join(" · ");
  return (
    <>
      <div className="relative">
        {more ? <div aria-hidden="true" className="absolute inset-x-3 top-3 -bottom-2 rounded-3xl border-2 border-line bg-white" /> : null}
        <article
          onPointerDown={down} onPointerMove={(e) => { if (from.current !== null) setX(e.clientX - from.current); }} onPointerUp={up} onPointerCancel={(e) => up(e, true)}
          style={{ transform: `translateX(${x}px) rotate(${x / 30}deg)`, transition: held ? "none" : "transform .2s ease-out", touchAction: "pan-y" }}
          className="relative cursor-grab overflow-hidden rounded-3xl bg-white shadow-[0_4px_16px_rgb(84_80_69/.16)] select-none"
        >
          <div className="relative aspect-square">
            <Portrait who={who} photo={who.photo} />
            {!who.photo && drawn(who.id) ? <p className="absolute bottom-3 left-3 mr-3 rounded-full bg-white/90 px-3 text-[.95rem] text-umber">시연용 그림</p> : null}
          </div>
          {x ? <p aria-hidden="true" className={`absolute top-4 rounded-2xl px-4 py-2 text-[1.2rem] font-extrabold ${x > 0 ? "left-4 bg-sun text-ink" : "right-4 bg-umber text-white"}`} style={{ opacity: Math.min(Math.abs(x) / FAR, 1) }}>{x > 0 ? "친구 요청" : "다음 이웃"}</p> : null}
          <div className="flex flex-col gap-2 p-4">
            <div className="flex flex-wrap items-baseline gap-x-3"><h2 className="text-[1.4rem]!">{who.nick} 님</h2>{facts ? <p>{facts}</p> : null}</div>
            <ul aria-label="좋아하는 것" className="flex flex-wrap gap-2">{who.interests.map((t) => <li key={t} className="rounded-full bg-butter px-3 py-1 font-bold text-umber">{t}</li>)}</ul>
            <p className="leading-snug"><span className="font-bold text-bark">나와 같은 점 </span>{who.same.join(", ")}</p>
          </div>
        </article>
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(7.4rem,100%),1fr))] gap-3">
        <button className="btn line" onClick={() => leave(-1)}>다음 이웃</button>
        <button className="btn main" onClick={() => leave(1)}>친구 요청</button>
      </div>
    </>
  );
}

export default function Meet() {
  const { me } = useMe();
  const { data, error, reload } = useApi<{ on: boolean; picks: Neighbor[] }>("meet");
  const [at, setAt] = useState(0);
  const [asking, setAsking] = useState(false);
  const [sent, setSent] = useState("");
  if (!data) return <Loading error={error} reload={reload} />;
  const who = data.picks[at];
  const move = (n: number) => { setAt(n); setSent(""); };
  return (
    <div className="page gap-4! overflow-x-clip pt-2!">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3"><h1>새 이웃 만나기</h1>{who ? <p className="font-bold text-soft" aria-label={`${data.picks.length}명 중 ${at + 1}번째`}>{at + 1} / {data.picks.length}</p> : null}</div>
      {sent ? <p role="status" className="rounded-2xl bg-honey px-4 py-3 font-bold text-umber">{sent} 님께 친구 요청을 보냈어요. 수락하시면 친구가 돼요.</p> : null}
      {!me.verified ? <Gate /> : !data.on ? (
        <div className="card"><p>이웃 소개를 켜시면 비슷한 이웃을 한 분씩 보여 드려요. 내 별명과 관심사, 올린 사진도 이웃에게 보여요.</p><Link href="/settings" className="btn main">설정에서 켜기</Link></div>
      ) : who && asking ? (
        <Greet key={who.id} who={who} onCancel={() => setAsking(false)} onDone={() => { setSent(who.nick); reload().then(() => setAsking(false)); }} />
      ) : who ? (
        <>
          <Card key={who.id} who={who} more={at < data.picks.length - 1} onNext={() => move(at + 1)} onAsk={() => { setSent(""); setAsking(true); }} />
          <p className="text-center text-soft">사진을 옆으로 밀어도 돼요. 인사말을 확인한 뒤에 요청이 가요.</p>
          <div className="flex flex-wrap items-center justify-between gap-2">
            {at ? <button className="btn plain" onClick={() => move(at - 1)}>이전 이웃</button> : <span />}
            <Safety key={who.id} who={who} kind={who.photo ? "photo" : undefined} target={who.photo ?? undefined} onBlocked={reload} />
          </div>
        </>
      ) : (
        <div className="card">
          <h2>{data.picks.length ? "오늘 소개할 이웃을 모두 보셨어요" : "오늘은 소개할 이웃이 더 없어요"}</h2>
          <p>하루에 세 분까지 소개해 드려요. 내일 다시 들러 주세요.</p>
          {data.picks.length ? <button className="btn main" onClick={() => move(0)}>처음부터 다시 보기</button> : null}
          {me.photo ? null : <Link href="/settings" className="btn line">내 사진 올리기</Link>}
        </div>
      )}
    </div>
  );
}
