"use client";
import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import Gate from "@/components/gate";
import Greet from "@/components/greet";
import Portrait, { drawn } from "@/components/portrait";
import { useMe } from "@/components/shell";
import { api, Loading, Problem, Safety, useAction, useApi, type Person } from "@/components/ui";

type Neighbor = Person & { same: string[]; photo: number | null; interests: string[]; age: string | null; gu: string | null };
const SMALL = 80; // 사진은 이보다 작게 줄이지 않는다. 글자를 크게 키워 자리가 모자라면 아래로 밀어 본다.

// 모든 내용이 한 화면에 들어오도록 넘치는 만큼 사진을 줄인다.
function useFit(note: string) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    let on = true;
    const fit = () => {
      const el = box.current;
      if (!on || !el) return;
      el.style.width = "100%";
      const over = document.documentElement.scrollHeight - innerHeight;
      if (over > 0) el.style.width = `${Math.max(SMALL, el.offsetWidth - over)}px`;
    };
    fit();
    document.fonts.ready.then(fit);
    addEventListener("resize", fit);
    return () => { on = false; removeEventListener("resize", fit); };
  }, [note]);
  return box;
}

function Card({ who, note, onPrev, onNext, onAsk }: { who: Neighbor; note: string; onPrev?: () => void; onNext: () => void; onAsk: () => void }) {
  const box = useFit(note);
  const facts = [who.age, who.gu].filter(Boolean).join(" · ");
  return (
    <>
      <article className="relative overflow-hidden rounded-3xl bg-white shadow-[0_4px_16px_rgb(84_80_69/.16)]">
        <div ref={box} className="relative mx-auto mt-2 aspect-square overflow-hidden rounded-3xl">
          <Portrait who={who} photo={who.photo} />
        </div>
        {!who.photo && drawn(who.id) ? <p className="absolute top-3 left-3 rounded-full bg-butter px-3 text-[.95rem] whitespace-nowrap text-umber">시연용 그림</p> : null}
        <div className="flex flex-col gap-2 px-4 pt-3 pb-4">
          <div className="flex flex-wrap items-baseline gap-x-3"><h2 className="text-[1.4rem]!">{who.nick} 님</h2>{facts ? <p>{facts}</p> : null}</div>
          <ul aria-label="좋아하는 것" className="flex flex-wrap gap-2">{who.interests.map((t) => <li key={t} className="rounded-full bg-butter px-3 py-1 font-bold text-umber">{t}</li>)}</ul>
          <p className="leading-snug"><span className="font-bold text-bark">나와 같은 점 {who.same.length}개 </span>{who.same.join(", ")}</p>
        </div>
      </article>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(5rem,100%),1fr))] gap-3">
        {/* 첫 이웃에서도 자리를 지켜 "다음 이웃" 버튼이 움직이지 않게 한다. */}
        <button className="btn line px-1!" disabled={!onPrev} onClick={onPrev}>이전 이웃</button>
        <button className="btn line px-1!" onClick={onNext}>다음 이웃</button>
        <button className="btn main px-1!" onClick={onAsk}>친구 요청</button>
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
  const { busy, error: problem, act } = useAction();
  if (!data) return <Loading error={error} reload={reload} />;
  const who = data.picks[at];
  // 숨기면 목록에서 빠지고 같은 자리에 다음 이웃이 온다.
  const hide = (id: number) => act(async () => { await api("POST", `picks/${id}`, { action: "hide" }); setSent(""); await reload(); });
  const move = (n: number) => { setAt(n); setSent(""); };
  return (
    <div className="page gap-3! overflow-x-clip pt-1! pb-2!">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3"><h1>새 이웃 만나기</h1>{who ? <p className="font-bold text-soft" aria-label={`${data.picks.length}명 중 ${at + 1}번째`}>{at + 1} / {data.picks.length}</p> : null}</div>
      {sent ? <p role="status" className="rounded-2xl bg-honey px-4 py-3 font-bold text-umber">{sent} 님께 친구 요청을 보냈어요. 수락하시면 친구가 돼요.</p> : null}
      {!me.verified ? <Gate /> : !data.on ? (
        <div className="card"><p>이웃 소개를 켜시면 비슷한 이웃을 한 분씩 보여 드려요. 내 별명과 관심사, 올린 사진도 이웃에게 보여요.</p><Link href="/settings" className="btn main">설정에서 켜기</Link></div>
      ) : who && asking ? (
        <Greet key={who.id} who={who} onCancel={() => setAsking(false)} onDone={() => { setSent(who.nick); reload().then(() => setAsking(false)); }} />
      ) : who ? (
        <>
          <Card key={who.id} who={who} note={sent} onPrev={at ? () => move(at - 1) : undefined} onNext={() => move(at + 1)} onAsk={() => { setSent(""); setAsking(true); }} />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button className="btn plain" disabled={busy} aria-label={`${who.nick} 님 숨기기`} onClick={() => hide(who.id)}>숨기기</button>
            <Safety key={who.id} who={who} kind={who.photo ? "photo" : undefined} target={who.photo ?? undefined} onBlocked={reload} />
          </div>
          <Problem text={problem} />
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
