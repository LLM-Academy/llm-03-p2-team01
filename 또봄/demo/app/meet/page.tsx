"use client";
import Link from "next/link";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import Gate from "@/components/gate";
import { Pinned } from "@/components/pinned";
import Portrait, { drawn } from "@/components/portrait";
import { useMe } from "@/components/shell";
import { api, Loading, Problem, Safety, useAction, useApi, type Person } from "@/components/ui";

type Neighbor = Person & { same: string[]; photo: number | null; interests: string[]; gu: string | null };
const TALL = 320; // 얼굴이 너무 크게 다가오지 않게 사진 높이는 이보다 키우지 않는다.
const LOW = 0.74; // 이름이 얼굴을 가리지 않게 사진 높이는 폭의 이 비율보다 줄이지 않는다. 자리가 모자라면 아래로 내려서 본다.
const GAP = 30; // 숨기기 줄과 버튼 사이. 버튼 칸의 안쪽 여백까지 더한 값이라 화면이 스크롤되지 않는다
// 아래 버튼 세 개. 글자를 화면 폭에 맞춰 19~30px로 바꿔 어느 휴대폰에서도 한 줄로 보인다. 46px은 버튼 사이와 테두리, 11.9는 네 글자와 빈칸 세 묶음의 폭이다.
const FIT = "min-h-[68px] px-0.5! leading-tight whitespace-nowrap text-[max(19px,min(1.5rem,calc((100cqw-46px)/11.9)))] @max-[12rem]:text-[1.5rem]";

// 숨기기와 신고·차단까지 내리지 않고 보이도록, 아래에 붙은 버튼에 가리는 만큼만 사진 높이를 줄인다.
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

// 사진이 카드 위쪽을 채우고 그 위에 별명과 동네를 얹는다. 설명은 흰 바탕에 큰 글씨로 둔다. 넘기기와 친구 요청은 내리지 않아도 보이게 하단 메뉴 위에 붙인다.
function Card({ who, note, onPrev, onNext, onAsk, busy, children }: { who: Neighbor; note: string; onPrev?: () => void; onNext: () => void; onAsk: () => void; busy: boolean; children: ReactNode }) {
  const { box, end, bar } = useFit(note);
  const others = who.interests.filter((t) => !who.same.includes(t)); // 같은 점에 나온 취미는 다시 적지 않는다
  return (
    <>
      {/* 컴퓨터처럼 넓고 낮은 화면에서는 카드 폭을 화면 높이에 맞춰 줄인다. */}
      <article className="relative mx-auto w-full max-w-[400px] @min-[22rem]:max-w-[min(400px,43svh)] overflow-hidden rounded-3xl bg-white shadow-[0_4px_16px_rgb(84_80_69/.22)]">
        <div ref={box} data-photo className="relative overflow-hidden">
          {/* 그림은 정사각형 그대로 두고 아래쪽만 자른다. 올린 사진은 자리에 맞춰 채운다. */}
          <div className={who.photo ? "size-full" : "aspect-square w-full"}><Portrait who={who} photo={who.photo} /></div>
          <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-baseline gap-x-3 bg-linear-to-t from-black/85 via-black/60 to-transparent px-4 pt-8 pb-2 text-white">
            <h2 className="text-[min(1.7rem,11vw)]! leading-tight text-white!">{who.nick} 님</h2>{who.gu ? <p className="text-[min(1.2rem,8vw)] leading-tight font-bold">{who.gu}</p> : null}
          </div>
        </div>
        {!who.photo && drawn(who.id) ? <p className="absolute top-3 left-3 rounded-full bg-butter px-2 text-[.95rem] leading-tight whitespace-nowrap text-umber">시연용</p> : null}
        <div className="flex flex-col gap-2 px-4 pt-2 pb-3 text-[1.3rem]">
          <p className="leading-snug font-bold"><span className="text-bark">나와 같은 점 {who.same.length}개 </span>{who.same.join(", ")}</p>
          {others.length ? <ul aria-label="좋아하는 것" className="flex flex-wrap gap-2">{others.map((t) => <li key={t} className="rounded-full bg-butter px-3 py-0.5 font-bold text-umber">{t}</li>)}</ul> : null}
        </div>
      </article>
      <div ref={end} className="flex flex-col gap-3">{children}</div>
      {/* 글자를 크게 키우면 버튼이 화면을 덮으므로 붙이지 않고 한 줄에 하나씩 놓는다. */}
      <div className="contents @max-[12rem]:*:static @max-[12rem]:*:mt-0">
        <Pinned>
          <div ref={bar} className="grid grid-cols-3 gap-[10px] @max-[12rem]:grid-cols-1">
            {/* 첫 이웃에서도 자리를 지켜 "다음 이웃" 버튼이 움직이지 않게 한다. */}
            <button className={`btn line ${FIT}`} disabled={!onPrev} onClick={onPrev}>이전 이웃</button>
            <button className={`btn main ${FIT}`} disabled={busy} onClick={onAsk}>친구 요청</button>
            <button className={`btn line ${FIT}`} onClick={onNext}>다음 이웃</button>
          </div>
        </Pinned>
      </div>
    </>
  );
}

export default function Meet() {
  const { me } = useMe();
  const { data, error, reload } = useApi<{ on: boolean; picks: Neighbor[] }>("meet");
  const [at, setAt] = useState(0);
  const [sent, setSent] = useState("");
  const { busy, error: problem, act } = useAction();
  if (!data) return <Loading error={error} reload={reload} />;
  const who = data.picks[at];
  // 숨기면 목록에서 빠지고 같은 자리에 다음 이웃이 온다.
  const hide = (id: number) => act(async () => { await api("POST", `picks/${id}`, { action: "hide" }); setSent(""); await reload(); });
  // 인사말 없이 바로 보낸다. 보낸 이웃은 목록에서 빠지고 같은 자리에 다음 이웃이 오므로, 두 번 눌러 다음 이웃에게도 보내지 않게 잠시 버튼을 쉰다.
  const ask = (u: Neighbor) => act(async () => {
    setSent("");
    await api("POST", "connections", { userId: u.id });
    setSent(u.nick);
    await reload();
    scrollTo(0, 0);
    await new Promise((done) => setTimeout(done, 1000));
  });
  const move = (n: number) => { setAt(n); setSent(""); };
  return (
    <div className="page @container grow gap-3! overflow-x-clip pt-3! pb-0!">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3"><h1>새 이웃 만나기</h1>{who ? <p className="font-bold text-soft" aria-label={`${data.picks.length}명 중 ${at + 1}번째`}>{at + 1} / {data.picks.length}</p> : null}</div>
      {sent ? <p role="status" className="rounded-2xl bg-honey px-4 py-3 font-bold text-umber">{sent} 님께 친구 요청을 보냈어요. 수락하시면 친구가 돼요.</p> : null}
      {!me.verified ? <Gate /> : !data.on ? (
        <div className="card"><p>이웃 소개를 켜시면 비슷한 이웃을 한 분씩 보여 드려요. 내 별명과 관심사, 올린 사진도 이웃에게 보여요.</p><Link href="/settings" className="btn main">설정에서 켜기</Link></div>
      ) : who ? (
        <Card key={who.id} who={who} note={sent} onPrev={at ? () => move(at - 1) : undefined} onNext={() => move(at + 1)} busy={busy} onAsk={() => ask(who)}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button className="btn plain" disabled={busy} aria-label={`${who.nick} 님 숨기기`} onClick={() => hide(who.id)}>숨기기</button>
            <Safety who={who} kind={who.photo ? "photo" : undefined} target={who.photo ?? undefined} onBlocked={reload} />
          </div>
          <Problem text={problem} />
        </Card>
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
