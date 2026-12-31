"use client";
import Link from "next/link";
import { useState } from "react";
import Gate from "@/components/gate";
import Portrait, { drawn } from "@/components/portrait";
import { useMe } from "@/components/shell";
import { KMS, kmName } from "@/lib/near";
import { api, Loading, Problem, useAction, useApi, type Person } from "@/components/ui";

type Neighbor = Person & { photo: number | null; interests: string[]; gu: string | null; km: number | null };

// 사진 양옆 한가운데에 얹는 화살표
function Arrow({ next, onClick }: { next?: boolean; onClick?: () => void }) {
  return (
    <button aria-label={next ? "다음 이웃" : "이전 이웃"} disabled={!onClick} onClick={onClick} className={`absolute top-1/2 z-10 flex size-[56px] -translate-y-1/2 items-center justify-center rounded-full border-2 border-wheat bg-white text-umber shadow-[0_2px_8px_rgb(84_80_69/.3)] disabled:invisible ${next ? "right-2" : "left-2"}`}>
      <svg width="30" height="30" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={next ? "M10 5l9 9-9 9" : "M18 5l-9 9 9 9"} /></svg>
    </button>
  );
}

// 사진은 늘 정사각형이고, 그 위에 관심사, 별명, 동네를 차례로 얹는다. 친구 요청 버튼은 카드 안 흰 바탕에 둔다(사용자가 2026-12-31에 요청).
// 글자를 크게 키워도 한가운데의 화살표를 가리지 않게 글자 크기를 화면 폭에 맞춰 묶는다.
function Card({ who, order, onPrev, onNext, onAsk, busy, problem }: { who: Neighbor; order: string; onPrev?: () => void; onNext: () => void; onAsk: () => void; busy: boolean; problem: string }) {
  return (
    <div className="-mx-2.5">
      {/* 컴퓨터처럼 넓고 낮은 화면에서는 카드 폭을 화면 높이에 맞춰 줄인다. */}
      <article aria-label={`${who.nick} 님, ${order}`} className="mx-auto max-w-[max(60svh,340px)] rounded-3xl bg-white shadow-[0_2px_10px_rgb(84_80_69/.08)]">
        <div data-photo className="relative aspect-square overflow-hidden rounded-t-3xl">
          <div className="size-full"><Portrait who={who} photo={who.photo} face /></div>
          <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-baseline gap-x-3 bg-linear-to-t from-black/85 via-black/60 to-transparent px-4 pt-8 pb-2 text-white">
            <ul aria-label="관심사" className="flex w-full flex-wrap gap-x-3 text-[max(19px,min(1rem,5vw))] leading-tight font-bold">{who.interests.map((t) => <li key={t}>{t}</li>)}</ul>
            <h2 className="text-[min(1.7rem,11vw)]! leading-tight text-white!">{who.nick} 님</h2>{who.gu || who.km ? <p className="text-[max(19px,min(1.2rem,6vw))] leading-tight font-bold">{[who.gu, who.km && kmName(who.km)].filter(Boolean).join(" · ")}</p> : null}
          </div>
          {!who.photo && drawn(who.id) ? <p className="absolute top-3 left-3 rounded-full bg-butter px-2 text-[.95rem] leading-tight whitespace-nowrap text-umber">시연용</p> : null}
          <Arrow onClick={onPrev} />
          <Arrow next onClick={onNext} />
        </div>
        <div className="flex flex-col gap-2 p-4">
          <Problem text={problem} />
          <button className="btn main big w-full px-2! leading-tight whitespace-nowrap" disabled={busy} onClick={onAsk}>친구 요청</button>
        </div>
      </article>
    </div>
  );
}

export default function Meet() {
  const { me, refresh } = useMe();
  const { data, error, reload } = useApi<{ on: boolean; picks: Neighbor[] }>("meet");
  const [at, setAt] = useState(0);
  const [sent, setSent] = useState("");
  const { busy, error: problem, act } = useAction();
  if (!data) return <Loading error={error} reload={reload} />;
  const who = data.picks[at];
  const card = me.verified && data.on && !!who;
  // 인사말 없이 바로 보낸다. 보낸 이웃은 목록에서 빠지고 같은 자리에 다음 이웃이 오므로, 두 번 눌러 다음 이웃에게도 보내지 않게 잠시 버튼을 쉰다.
  const ask = (u: Neighbor) => act(async () => {
    setSent("");
    await api("POST", "connections", { userId: u.id });
    setSent(u.nick);
    await reload();
    scrollTo(0, 0);
    await new Promise((done) => setTimeout(done, 1000));
  });
  // 가까이에 소개할 이웃이 모자라면 다음 거리로 넓혀 찾는다.
  const wider = me.near ? KMS[KMS.indexOf(me.near) + 1] : undefined;
  const widen = (km: number) => act(async () => { await api("POST", "me/spot", { km }); setAt(0); setSent(""); refresh(); await reload(); });
  const move = (n: number) => { setAt(n); setSent(""); };
  return (
    <div className={`page grow gap-3! overflow-x-clip ${card ? "pt-3! pb-3!" : ""}`}>
      {/* 이웃 카드가 있을 때는 제목과 순서를 화면에 적지 않고 읽어 주는 기능에만 남긴다. */}
      <h1 className={card ? "sr-only" : ""}>새 이웃 만나기</h1>
      {sent ? <p role="status" className="rounded-2xl bg-honey px-4 py-3 font-bold text-umber">{sent} 님께 친구 요청을 보냈어요. 수락하시면 친구가 돼요.</p> : null}
      {!me.verified ? <Gate /> : !data.on ? (
        <div className="card"><p>이웃 소개를 켜시면 비슷한 이웃을 한 분씩 보여 드려요. 내 별명과 관심사, 올린 사진도 이웃에게 보여요.</p><Link href="/settings" className="btn main big">설정에서 켜기</Link></div>
      ) : who ? (
        <Card key={who.id} who={who} order={`${data.picks.length}명 중 ${at + 1}번째`} onPrev={at ? () => move(at - 1) : undefined} onNext={() => move(at + 1)} busy={busy} problem={problem} onAsk={() => ask(who)} />
      ) : (
        <div className="card">
          <h2>{data.picks.length ? "오늘 소개할 이웃을 모두 보셨어요" : me.near ? `${kmName(me.near)}에는 소개할 이웃이 없어요` : "오늘은 소개할 이웃이 더 없어요"}</h2>
          <p>하루에 세 분까지 소개해 드려요. 내일 다시 들러 주세요.</p>
          {wider !== undefined && data.picks.length < 3 ? <button className="btn main big" disabled={busy} onClick={() => widen(wider)}>{wider ? `${wider}km까지 넓혀 찾기` : "거리 상관없이 찾기"}</button> : null}
          <Problem text={problem} />
          {data.picks.length ? <button className="btn main big" onClick={() => move(0)}>처음부터 다시 보기</button> : null}
          {me.photo ? null : <Link href="/settings" className="btn line">내 사진 올리기</Link>}
        </div>
      )}
    </div>
  );
}
