"use client";
import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import Gate from "@/components/gate";
import Portrait, { drawn } from "@/components/portrait";
import { useMe } from "@/components/shell";
import { KMS, kmName } from "@/lib/near";
import { api, Loading, Problem, useAction, useApi, type Person } from "@/components/ui";

type Neighbor = Person & { photo: number | null; interests: string[]; gu: string | null; km: number | null };
const TALL = 1.35; // 사진 높이는 폭의 이 비율까지만 키운다. 더 길면 정사각형 사진의 양옆이 많이 잘린다.
const LOW = 0.74; // 이름이 얼굴을 가리지 않게 사진 높이는 폭의 이 비율보다 줄이지 않는다. 자리가 모자라면 아래로 내려서 본다.
const GAP = 14; // 카드와 하단 메뉴 사이

// 사진이 남는 높이를 모두 쓰되, 친구 요청 버튼까지 카드 전체가 내리지 않고 하단 메뉴 위에 보이게 높이를 맞춘다.
function useFit(note: string) {
  const box = useRef<HTMLDivElement>(null);
  const name = useRef<HTMLDivElement>(null);
  const info = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    let on = true;
    const fit = () => {
      const el = box.current;
      const nav = document.querySelector("nav");
      if (!on || !el || !name.current || !end.current || !nav) return;
      const wide = el.offsetWidth;
      const tall = wide * TALL;
      el.style.height = `${tall}px`;
      const over = end.current.getBoundingClientRect().bottom + scrollY + GAP - (innerHeight - nav.offsetHeight);
      // 글자를 크게 키워 이름이 여러 줄이 되어도 한가운데의 화살표가 이름을 가리지 않게 한다.
      el.style.height = `${Math.max(wide * LOW, name.current.offsetHeight * 2, tall - Math.max(over, 0))}px`;
    };
    fit();
    document.fonts.ready.then(fit);
    addEventListener("resize", fit);
    const seen = new ResizeObserver(fit); // 글자 크기나 설명의 줄 수가 바뀌면 다시 맞춘다
    if (info.current) seen.observe(info.current);
    return () => { on = false; seen.disconnect(); removeEventListener("resize", fit); };
  }, [note]);
  return { box, name, info, end };
}

// 사진 양옆 한가운데에 얹는 화살표
function Arrow({ next, onClick }: { next?: boolean; onClick?: () => void }) {
  return (
    <button aria-label={next ? "다음 이웃" : "이전 이웃"} disabled={!onClick} onClick={onClick} className={`absolute top-1/2 z-10 flex size-[56px] -translate-y-1/2 items-center justify-center rounded-full border-2 border-wheat bg-white text-umber shadow-[0_2px_8px_rgb(84_80_69/.3)] disabled:invisible ${next ? "right-2" : "left-2"}`}>
      <svg width="30" height="30" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={next ? "M10 5l9 9-9 9" : "M18 5l-9 9 9 9"} /></svg>
    </button>
  );
}

// 사진이 카드 위쪽을 크게 채우고 그 위에 별명과 동네를 얹는다. 관심사와 친구 요청 버튼은 카드 안 흰 바탕에 둔다(사용자가 2026-12-31에 요청).
function Card({ who, order, note, onPrev, onNext, onAsk, busy, problem }: { who: Neighbor; order: string; note: string; onPrev?: () => void; onNext: () => void; onAsk: () => void; busy: boolean; problem: string }) {
  const { box, name, info, end } = useFit(note);
  return (
    <div className="-mx-2.5">
      {/* 컴퓨터처럼 넓고 낮은 화면에서는 카드 폭을 화면 높이에 맞춰 줄인다. */}
      <article aria-label={`${who.nick} 님, ${order}`} className="mx-auto max-w-[max(60svh,340px)] rounded-3xl bg-white shadow-[0_2px_10px_rgb(84_80_69/.08)]">
        <div ref={box} data-photo className="@container-size relative overflow-hidden rounded-t-3xl">
          {/* 그림은 자리를 다 덮는 정사각형으로 두고 넘치는 쪽만 자른다. 올린 사진은 자리에 맞춰 채운다. */}
          <div className={who.photo ? "size-full" : "absolute top-0 left-1/2 aspect-square w-[max(100cqw,100cqh)] -translate-x-1/2"}><Portrait who={who} photo={who.photo} face /></div>
          <div ref={name} className="absolute inset-x-0 bottom-0 flex flex-wrap items-baseline gap-x-3 bg-linear-to-t from-black/85 via-black/60 to-transparent px-4 pt-8 pb-2 text-white">
            <h2 className="text-[min(1.7rem,11vw)]! leading-tight text-white!">{who.nick} 님</h2>{who.gu || who.km ? <p className="text-[min(1.2rem,8vw)] leading-tight font-bold">{[who.gu, who.km && kmName(who.km)].filter(Boolean).join(" · ")}</p> : null}
          </div>
          {!who.photo && drawn(who.id) ? <p className="absolute top-3 left-3 rounded-full bg-butter px-2 text-[.95rem] leading-tight whitespace-nowrap text-umber">시연용</p> : null}
          <Arrow onClick={onPrev} />
          <Arrow next onClick={onNext} />
        </div>
        <div ref={info} className="flex flex-col gap-2 px-4 pt-3 pb-4 text-[1.3rem]">
          <ul aria-label="관심사" className="flex flex-wrap gap-2">{who.interests.map((t) => <li key={t} className="rounded-full bg-butter px-3 py-0.5 font-bold text-umber">{t}</li>)}</ul>
          <Problem text={problem} />
          <button className="btn main big mt-1 w-full px-2! leading-tight whitespace-nowrap" disabled={busy} onClick={onAsk}>친구 요청</button>
        </div>
      </article>
      <div ref={end} />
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
        <Card key={who.id} who={who} order={`${data.picks.length}명 중 ${at + 1}번째`} note={sent} onPrev={at ? () => move(at - 1) : undefined} onNext={() => move(at + 1)} busy={busy} problem={problem} onAsk={() => ask(who)} />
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
