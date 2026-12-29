"use client";
import Link from "next/link";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import Gate from "@/components/gate";
import Greet from "@/components/greet";
import { Pinned } from "@/components/pinned";
import Portrait, { drawn } from "@/components/portrait";
import { useMe } from "@/components/shell";
import { api, Loading, Problem, Safety, useAction, useApi, type Person } from "@/components/ui";

type Neighbor = Person & { same: string[]; photo: number | null; interests: string[]; gu: string | null };
const SMALL = 200; // 얼굴이 잘 보이게 사진은 이보다 작게 줄이지 않는다. 자리가 모자라면 아래로 내려서 본다.
const GAP = 20; // 같은 점과 버튼 칸 사이

// 받침이 있으면 을, 없으면 를. 한글로 끝나지 않으면 붙이지 않는다.
const object = (t: string) => { const c = t.charCodeAt(t.length - 1) - 0xac00; return c < 0 || c > 11171 ? t : `${t}${c % 28 ? "을" : "를"}`; };
// 골라서 보낼 수 있는 추천 인사. 첫 줄은 두 분의 실제로 같은 점(좋아하는 것, 사는 곳, 만나고 싶은 친구 순서)으로 만든다. AI를 쓰지 않는다.
function ideasFor({ same, interests, gu }: Neighbor) {
  const like = same.find((t) => interests.includes(t));
  const want = same.find((t) => t !== gu);
  const mine = like ? `저도 ${object(like)} 좋아해요.` : gu && same.includes(gu) ? `저도 ${gu}에 살아요.` : want ? `저도 ${object(want)} 찾고 있어요.` : "새 이웃을 만나고 싶어요.";
  return [`안녕하세요. ${mine} 친구 해요.`, "안녕하세요. 편하게 이야기 나누고 싶어요.", "안녕하세요. 요즘 어떻게 지내세요?"];
}

// 나와 같은 점까지 내리지 않고 보이도록, 아래에 붙은 버튼에 가리는 만큼만 사진을 줄인다.
function useFit(note: string) {
  const box = useRef<HTMLDivElement>(null);
  const same = useRef<HTMLParagraphElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    let on = true;
    const fit = () => {
      const el = box.current;
      if (!on || !el || !same.current || !bar.current) return;
      el.style.width = "100%";
      const over = same.current.getBoundingClientRect().bottom + scrollY + GAP - bar.current.getBoundingClientRect().top;
      if (over > 0) el.style.width = `${Math.max(SMALL, el.offsetWidth - over)}px`;
    };
    fit();
    document.fonts.ready.then(fit);
    addEventListener("resize", fit);
    return () => { on = false; removeEventListener("resize", fit); };
  }, [note]);
  return { box, same, bar };
}

// 사진, 별명, 같은 점을 먼저 보여준다. 넘기기와 친구 요청은 내리지 않아도 보이게 하단 메뉴 위에 붙인다.
function Card({ who, note, onPrev, onNext, onAsk, children }: { who: Neighbor; note: string; onPrev?: () => void; onNext: () => void; onAsk: () => void; children: ReactNode }) {
  const { box, same, bar } = useFit(note);
  return (
    <>
      <article className="relative overflow-hidden rounded-3xl bg-white shadow-[0_4px_16px_rgb(84_80_69/.16)]">
        <div ref={box} className="relative mx-auto mt-[8px] aspect-square overflow-hidden rounded-3xl">
          <Portrait who={who} photo={who.photo} />
        </div>
        {!who.photo && drawn(who.id) ? <p className="absolute top-3 left-3 rounded-full bg-butter px-2 text-[.95rem] leading-tight whitespace-nowrap text-umber">시연용</p> : null}
        <div className="flex flex-col gap-2 px-4 pt-2 pb-4">
          <div className="flex flex-wrap items-baseline gap-x-3"><h2 className="text-[1.4rem]!">{who.nick} 님</h2>{who.gu ? <p>{who.gu}</p> : null}</div>
          <p ref={same} className="leading-snug"><span className="font-bold text-bark">나와 같은 점 {who.same.length}개 </span>{who.same.join(", ")}</p>
          <ul aria-label="좋아하는 것" className="flex flex-wrap gap-2">{who.interests.map((t) => <li key={t} className="rounded-full bg-butter px-3 py-1 font-bold text-umber">{t}</li>)}</ul>
        </div>
      </article>
      {children}
      {/* 글자를 크게 키우면 버튼이 화면을 덮으므로 붙이지 않고 한 줄에 하나씩 놓는다. */}
      <div className="contents @max-[12rem]:*:static @max-[12rem]:*:mt-0">
        <Pinned>
          <div ref={bar} className="grid grid-cols-3 gap-3 @max-[12rem]:grid-cols-1">
            {/* 첫 이웃에서도 자리를 지켜 "다음 이웃" 버튼이 움직이지 않게 한다. */}
            <button className="btn line px-1!" disabled={!onPrev} onClick={onPrev}>이전 이웃</button>
            <button className="btn line px-1!" onClick={onNext}>다음 이웃</button>
            <button className="btn main px-1!" onClick={onAsk}>친구 요청</button>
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
  const [asking, setAsking] = useState(false);
  const [sent, setSent] = useState("");
  const { busy, error: problem, act } = useAction();
  if (!data) return <Loading error={error} reload={reload} />;
  const who = data.picks[at];
  // 숨기면 목록에서 빠지고 같은 자리에 다음 이웃이 온다.
  const hide = (id: number) => act(async () => { await api("POST", `picks/${id}`, { action: "hide" }); setSent(""); await reload(); });
  const move = (n: number) => { setAt(n); setSent(""); };
  return (
    <div className="page @container gap-3! overflow-x-clip pt-1! pb-0!">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3"><h1>새 이웃 만나기</h1>{who ? <p className="font-bold text-soft" aria-label={`${data.picks.length}명 중 ${at + 1}번째`}>{at + 1} / {data.picks.length}</p> : null}</div>
      {sent ? <p role="status" className="rounded-2xl bg-honey px-4 py-3 font-bold text-umber">{sent} 님께 친구 요청을 보냈어요. 수락하시면 친구가 돼요.</p> : null}
      {!me.verified ? <Gate /> : !data.on ? (
        <div className="card"><p>이웃 소개를 켜시면 비슷한 이웃을 한 분씩 보여 드려요. 내 별명과 관심사, 올린 사진도 이웃에게 보여요.</p><Link href="/settings" className="btn main">설정에서 켜기</Link></div>
      ) : who && asking ? (
        <Greet key={who.id} who={who} ideas={ideasFor(who)} onCancel={() => setAsking(false)} onDone={() => { setSent(who.nick); reload().then(() => setAsking(false)); }} />
      ) : who ? (
        <Card key={who.id} who={who} note={sent} onPrev={at ? () => move(at - 1) : undefined} onNext={() => move(at + 1)} onAsk={() => { setSent(""); setAsking(true); }}>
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
