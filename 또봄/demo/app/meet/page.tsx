"use client";
import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import Gate from "@/components/gate";
import { Pinned } from "@/components/pinned";
import Portrait, { drawn } from "@/components/portrait";
import { useMe } from "@/components/shell";
import { KMS, kmName } from "@/lib/near";
import { api, Loading, Problem, useAction, useApi, type Person } from "@/components/ui";

type Neighbor = Person & { same: string[]; photo: number | null; interests: string[]; gu: string | null; km: number | null };
const TALL = 320; // 얼굴이 너무 크게 다가오지 않게 사진 높이는 이보다 키우지 않는다.
const LOW = 0.74; // 이름이 얼굴을 가리지 않게 사진 높이는 폭의 이 비율보다 줄이지 않는다. 자리가 모자라면 아래로 내려서 본다.
const GAP = 30; // 카드와 버튼 사이. 버튼 칸의 안쪽 여백까지 더한 값이라 화면이 스크롤되지 않는다

// 카드 설명까지 내리지 않고 보이도록, 아래에 붙은 버튼에 가리는 만큼만 사진 높이를 줄인다.
function useFit(note: string) {
  const box = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    let on = true;
    const fit = () => {
      const el = box.current;
      if (!on || !el || !end.current || !bar.current) return;
      const wide = el.offsetWidth;
      const tall = Math.min(TALL, wide);
      el.style.height = `${tall}px`;
      const over = end.current.getBoundingClientRect().bottom + scrollY + GAP - bar.current.getBoundingClientRect().top;
      if (over > 0) el.style.height = `${Math.max(wide * LOW, tall - over)}px`;
    };
    fit();
    document.fonts.ready.then(fit);
    addEventListener("resize", fit);
    return () => { on = false; removeEventListener("resize", fit); };
  }, [note]);
  return { box, end, bar };
}

// 카드 양옆 한가운데의 화살표. 휴대폰에서는 글자를 가리지 않을 만큼만 카드에 걸치고, 자리가 넉넉하면 카드 바깥에 둔다.
function Arrow({ next, onClick }: { next?: boolean; onClick?: () => void }) {
  return (
    <button aria-label={next ? "다음 이웃" : "이전 이웃"} disabled={!onClick} onClick={onClick} className={`absolute top-1/2 z-10 flex size-[56px] -translate-y-1/2 items-center justify-center rounded-full border-2 border-wheat bg-white text-umber shadow-[0_2px_8px_rgb(84_80_69/.3)] disabled:invisible ${next ? "-right-[42px] @min-[27rem]:-right-[68px]" : "-left-[42px] @min-[27rem]:-left-[68px]"}`}>
      <svg width="30" height="30" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={next ? "M10 5l9 9-9 9" : "M18 5l-9 9 9 9"} /></svg>
    </button>
  );
}

// 사진이 카드 위쪽을 채우고 그 위에 별명과 동네를 얹는다. 설명은 흰 바탕에 큰 글씨로 둔다. 친구 요청은 내리지 않아도 보이게 하단 메뉴 위에 붙인다.
function Card({ who, note, onPrev, onNext, onAsk, busy, problem }: { who: Neighbor; note: string; onPrev?: () => void; onNext: () => void; onAsk: () => void; busy: boolean; problem: string }) {
  const { box, end, bar } = useFit(note);
  const others = who.interests.filter((t) => !who.same.includes(t)); // 같은 점에 나온 취미는 다시 적지 않는다
  return (
    <>
      {/* 양옆에 화살표 자리를 25px씩 비운다. 컴퓨터처럼 넓고 낮은 화면에서는 카드 폭을 화면 높이에 맞춰 줄인다. */}
      <article className="relative mx-auto w-[calc(100%-50px)] max-w-[400px] @min-[22rem]:max-w-[min(400px,43svh)] rounded-3xl bg-white shadow-[0_2px_10px_rgb(84_80_69/.08)]">
        <div ref={box} data-photo className="relative overflow-hidden rounded-t-3xl">
          {/* 그림은 정사각형 그대로 두고 아래쪽만 자른다. 올린 사진은 자리에 맞춰 채운다. */}
          <div className={who.photo ? "size-full" : "aspect-square w-full"}><Portrait who={who} photo={who.photo} face /></div>
          <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-baseline gap-x-3 bg-linear-to-t from-black/85 via-black/60 to-transparent px-4 pt-8 pb-2 text-white">
            <h2 className="text-[min(1.7rem,11vw)]! leading-tight text-white!">{who.nick} 님</h2>{who.gu || who.km ? <p className="text-[min(1.2rem,8vw)] leading-tight font-bold">{[who.gu, who.km && kmName(who.km)].filter(Boolean).join(" · ")}</p> : null}
          </div>
        </div>
        <Arrow onClick={onPrev} />
        <Arrow next onClick={onNext} />
        {!who.photo && drawn(who.id) ? <p className="absolute top-3 left-3 rounded-full bg-butter px-2 text-[.95rem] leading-tight whitespace-nowrap text-umber">시연용</p> : null}
        <div className="flex flex-col gap-2 px-4 pt-2 pb-3 text-[1.3rem]">
          <p className="leading-snug font-bold"><span className="text-bark">나와 같은 점 {who.same.length}개 </span>{who.same.join(", ")}</p>
          {others.length ? <ul aria-label="좋아하는 것" className="flex flex-wrap gap-2">{others.map((t) => <li key={t} className="rounded-full bg-butter px-3 py-0.5 font-bold text-umber">{t}</li>)}</ul> : null}
        </div>
      </article>
      <div ref={end}><Problem text={problem} /></div>
      {/* 글자를 크게 키우면 버튼이 화면을 덮으므로 아래에 붙이지 않는다. */}
      <div className="contents @max-[12rem]:*:static @max-[12rem]:*:mt-0">
        <Pinned>
          <div ref={bar}><button className="btn main big w-full px-2! leading-tight whitespace-nowrap" disabled={busy} onClick={onAsk}>친구 요청</button></div>
        </Pinned>
      </div>
    </>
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
    <div className="page @container grow gap-3! overflow-x-clip pb-0!">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3"><h1>새 이웃 만나기</h1>{who ? <p className="font-bold text-soft" aria-label={`${data.picks.length}명 중 ${at + 1}번째`}>{at + 1} / {data.picks.length}</p> : null}</div>
      {sent ? <p role="status" className="rounded-2xl bg-honey px-4 py-3 font-bold text-umber">{sent} 님께 친구 요청을 보냈어요. 수락하시면 친구가 돼요.</p> : null}
      {!me.verified ? <Gate /> : !data.on ? (
        <div className="card"><p>이웃 소개를 켜시면 비슷한 이웃을 한 분씩 보여 드려요. 내 별명과 관심사, 올린 사진도 이웃에게 보여요.</p><Link href="/settings" className="btn main big">설정에서 켜기</Link></div>
      ) : who ? (
        <Card key={who.id} who={who} note={sent} onPrev={at ? () => move(at - 1) : undefined} onNext={() => move(at + 1)} busy={busy} problem={problem} onAsk={() => ask(who)} />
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
