"use client";
import { useEffect, useRef, useState } from "react";
import { useBgm } from "@/components/bgm";
import Composer, { Mic } from "@/components/composer";
import Gate from "@/components/gate";
import { useBack, useMe } from "@/components/shell";
import { fits } from "@/components/deco";
import { Figure, Seats, Stage, type Guest } from "@/components/stage";
import { api, Confirm, Listen, Loading, Problem, Safety, stopSound, useAction, useApi, wakeVoice, type Person, type Voice } from "@/components/ui";
import { DECOS, decosFor, decosIn, KINDS, looksOf, wear, type Deco, type Kind, type Look } from "@/lib/options";

type Entry = { id: number; title: string; author: Person; look: Look | null; deco: Deco[]; text: string | null; voice: Voice; claps: number; clapped: boolean; at: number };
type Mine = { id: number; title: string; status: string; note: string | null; text: string | null; voice: Voice };
type Fest = { id: number; title: string; intro: string; closes_at: number; open: boolean; entries: Entry[]; mine: Mine[]; seats: Guest[] };
type Act = { id: number; title: string; who: Guest; text: string | null; voice: Voice; claps: number; clapped: boolean; own: boolean; waiting: boolean; at: number };
const STATUS: Record<string, string> = { pending: "운영자가 확인하고 있어요", approved: "잔치에 올라갔어요", revise: "조금 고쳐 주세요", closed: "공개가 끝났어요" };
const REST = 5000; // 노래가 끝나고 박수를 칠 시간

export default function Festival() {
  const { me, refresh } = useMe();
  const { data, error, reload } = useApi<Fest>("festival");
  const { busy, error: problem, act } = useAction();
  const [inside, setInside] = useState(false);
  const [look, setLook] = useState<Look | null>(me.look);
  const [deco, setDeco] = useState<Deco[]>(me.deco);
  const [picking, setPicking] = useState<"look" | "deco" | "">(me.admin ? "" : "look"); // 모습을 고르고, 꾸미고, 들어간다
  const [kind, setKind] = useState<Kind | null>(me.look ? (me.look.startsWith("grandma") ? "grandma" : "grandpa") : null);
  const [at, setAt] = useState(0);
  const [round, setRound] = useState(0); // 처음부터 다시 볼 때 같은 분도 새로 올라오게 한다
  const [playing, setPlaying] = useState(false);
  const [over, setOver] = useState(false); // 이 노래를 끝까지 들었다
  const [cheer, setCheer] = useState(0);
  const [singing, setSinging] = useState(false);
  const leaveSong = useBack(singing, () => setSinging(false));
  const moveOn = useRef(() => {});
  const crowd = useRef<HTMLAudioElement | null>(null); // 박수 소리
  const hush = () => crowd.current?.pause();
  // 노래를 듣는 중에는 노래가 묻히지 않게 작게 낸다. 소리가 나지 않아도 박수는 그대로 보낸다.
  const applaud = () => {
    const a = (crowd.current ??= new Audio("/sound/cheer.wav"));
    a.volume = playing ? 0.45 : 0.9;
    a.currentTime = 0;
    a.play().catch(() => {});
  };
  useEffect(() => () => crowd.current?.pause(), []);

  const [music, setMusic] = useState(true);
  const openMusic = useBgm(inside && music && !playing && !singing); // 이웃의 노래와 내 녹음에는 섞이지 않게 멈춘다

  const self: Guest = { id: me.id, nick: me.nick, admin: me.admin, look, deco };
  const acts: Act[] = !data ? [] : [
    ...data.entries.map((e) => ({ ...e, who: { ...e.author, look: e.look, deco: e.deco }, own: e.author.id === me.id, waiting: false })),
    // 확인을 기다리는 내 노래는 나에게만 무대로 보인다. 저장한 때를 따로 받지 않으므로 먼저 저장된 노래들 바로 뒤에 둔다.
    ...data.mine.filter((m) => m.status === "pending").map((m) => ({ ...m, who: self, claps: 0, clapped: false, own: true, waiting: true, at: Math.max(0, ...data.entries.filter((e) => e.id < m.id).map((e) => e.at)) })),
  ];
  acts.sort((x, y) => x.at - y.at || x.id - y.id); // 노래가 저장된 순서대로 무대에 오른다
  // 객석도 노래가 저장된 순서로 앉고, 노래하지 않은 이웃은 그 뒤에 앉는다
  const turn = (id: number) => { const i = acts.findIndex((a) => a.who.id === id); return i < 0 ? acts.length : i; };
  const index = Math.max(0, acts.findIndex((a) => a.id === at));
  const now = acts[index] as Act | undefined;
  const last = index >= acts.length - 1;
  const show = (id: number) => { stopSound(); setOver(false); setCheer(0); setAt(id); setRound((r) => r + 1); scrollTo(0, 0); };

  useEffect(() => { moveOn.current = () => { if (!last) show(acts[index + 1].id); }; });
  useEffect(() => {
    if (!over || singing || last) return;
    const t = setTimeout(() => moveOn.current(), REST);
    return () => clearTimeout(t);
  }, [over, singing, last]);

  // 부르기를 마치거나 그만두면 맨 위의 무대부터 보이게 한다. 뒤로 가기가 예전 위치로 되돌린 다음에 올린다.
  useEffect(() => {
    const t = setTimeout(() => scrollTo(0, 0), 100);
    return () => clearTimeout(t);
  }, [singing]);

  if (!data) return <Loading error={error} reload={reload} />;
  const until = new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric", timeZone: "Asia/Seoul" }).format(data.closes_at);

  if (!inside) {
    const enter = () => {
      crowd.current ??= new Audio("/sound/cheer.wav"); // 박수를 누르면 바로 나게 미리 받아 둔다
      openMusic();
      wakeVoice(); // 누른 순간에 소리를 열어 두어야 노래가 저절로 나온다
      act(async () => {
        if (!me.admin && (look !== me.look || decosIn(deco, look).join() !== me.deco.join())) { await api("POST", "me/look", { look, deco }); refresh(); }
        if (!me.admin && me.verified) await api("POST", `festivals/${data.id}/seat`, {});
        await reload();
        setInside(true);
        show(acts[0]?.id ?? 0);
      });
    };
    return (
      <>
        <section className="head gap-3!">
          <p className="font-bold text-umber">이달의 노래잔치</p>
          <h1>{data.title}</h1>
          {picking === "deco" ? null : <><p>{data.intro}</p><p className="font-semibold">{data.open ? `${until}까지 노래를 받아요` : "노래 접수가 끝났어요"}</p></>}
        </section>
        <div className="page sheet">
          {picking === "look" ? (
            <section aria-label="내 모습 고르기" className="flex flex-col gap-3">
              <h2>어떤 모습으로 가실까요?</h2>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(6.5rem,100%),1fr))] gap-3">
                {(Object.keys(KINDS) as Kind[]).map((k) => <button key={k} type="button" className={`btn px-2! ${kind === k ? "bg-bark text-white" : "line"}`} aria-pressed={kind === k} onClick={() => { if (k !== kind) { setKind(k); setLook(null); } }}>{KINDS[k]}</button>)}
              </div>
              {kind ? <div className="grid grid-cols-[repeat(auto-fit,minmax(min(6.5rem,100%),1fr))] gap-3">
                {looksOf(kind).map(({ look: v, name }) => (
                  <button key={v} type="button" aria-pressed={look === v} onClick={() => { setLook(v); setPicking("deco"); scrollTo(0, 0); }} className={`flex flex-col items-center gap-2 rounded-3xl border-4 px-1 py-3 text-[1.1rem] font-bold ${look === v ? "border-bark bg-honey" : "border-line bg-white"}`}>
                    <Figure who={{ ...self, look: v, deco: [] }} size={230} />{name}
                  </button>
                ))}
              </div> : null}
            </section>
          ) : picking === "deco" && look ? (
            <section aria-label="꾸미기" className="flex flex-col gap-3">
              <h2>멋지게 꾸며 볼까요?</h2>
              <div className="flex justify-center rounded-3xl bg-butter pt-10 pb-3"><Figure who={self} size={320} /></div>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(6.5rem,100%),1fr))] gap-3">
                {decosFor(look).filter((d) => fits(look, d)).map((d) => { const on = deco.includes(d); return <button key={d} type="button" aria-pressed={on} className={`btn px-2! ${on ? "bg-bark text-white" : "line"}`} onClick={() => setDeco(wear(deco, d))}>{DECOS[d]}</button>; })}
              </div>
              <button type="button" className="btn plain" onClick={() => setPicking("look")}>모습 다시 고르기</button>
            </section>
          ) : null}
          {picking === "look" ? null : <button className="btn main big" disabled={busy || (!look && !me.admin)} onClick={enter}>잔치 들어가기</button>}
          <p className="text-center">{picking === "look" ? kind ? "마음에 드는 모습을 눌러 주세요." : "할머니와 할아버지 중에서 먼저 골라 주세요." : "객석에 앉아 노래를 들어요. 듣기만 하셔도 좋아요."}</p>
          <Problem text={problem} />
          <p className="text-soft">지금 보이는 이웃과 무대는 시연용 가상 자료예요.</p>
        </div>
      </>
    );
  }

  if (singing) {
    return (
      <div className="page">
        <h1>한 소절만 불러도 좋아요</h1>
        <p>마음에 들 때까지 다시 부르실 수 있어요.</p>
        <Composer purpose="festival" audience="저장하면 내 캐릭터가 무대에 서요. 이웃은 운영자가 확인한 뒤부터 잔치 동안 들을 수 있고, 끝나면 비공개로 바뀌어요." action="동의하고 저장하기" onSend={async (p) => {
          const { id } = await api<{ id: number }>("POST", `festivals/${data.id}/entries`, { ...p, agree: true });
          await reload();
          show(id);
          leaveSong();
        }} />
      </div>
    );
  }

  const onStage = now?.own ? me.id : now?.who.id;
  return (
    <>
      <Stage who={now?.who ?? null} act={round} singing={playing} petals={cheer} party={over} />
      <Seats me={me.admin || onStage === me.id ? null : self} others={data.seats.filter((s) => s.id !== onStage).sort((x, y) => turn(x.id) - turn(y.id))} cheer={cheer} party={over} />
      <div className="page sheet gap-4!">
        {now ? (
          <section aria-label="지금 무대" className="flex flex-col gap-3">
            <div className="text-center" role="status">
              <h1>{now.own ? "내 무대예요" : `${now.who.nick} 님`}</h1>
              <p className="font-bold">{now.title}</p>
              {now.waiting ? <p className="mt-2 rounded-2xl bg-butter p-3">지금은 나에게만 보여요. 운영자가 확인하면 이웃도 들을 수 있어요.</p> : null}
              {over ? <p className="mt-2 font-bold text-umber">{last ? "모든 무대가 끝났어요. 함께해 주셔서 고마워요." : "노래가 끝났어요. 곧 다음 분이 올라와요."}</p> : null}
            </div>
            {!me.verified || now.own || me.admin ? null : (
              <button className={`btn text-[1.2rem] ${now.clapped ? "bg-honey text-umber" : "main"}`} aria-pressed={now.clapped} disabled={busy} onClick={() => { if (now.clapped) hush(); else applaud(); act(async () => { if (!now.clapped) setCheer((c) => c + 1); await api("POST", `entries/${now.id}/clap`, { on: !now.clapped }); await reload(); }); }}>{now.clapped ? "박수 보냈어요" : "박수 보내기"}</button>
            )}
            {/* 박수 수는 비교되지 않게 노래한 본인과 운영자에게만 보여준다. */}
            {(now.own || me.admin) && now.claps ? <p className="text-center font-bold">박수 {now.claps}번 받았어요</p> : null}
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(7rem,100%),1fr))] gap-3">
              <div className="flex flex-col gap-2"><Listen key={round} text={now.text} voice={now.voice} className="line px-2!" label="다시 듣기" auto={1600} onStart={() => setOver(false)} onChange={setPlaying} onEnd={() => setOver(true)} /></div>
              {acts.length > 1 ? <button className="btn line px-2!" onClick={() => show(acts[last ? 0 : index + 1].id)}>{last ? "처음부터 보기" : "다음 무대"}</button> : null}
            </div>
            <p className="text-center font-bold text-soft">{index + 1}번째 무대 · 모두 {acts.length}개</p>
            <Problem text={problem || error} />
          </section>
        ) : <p className="text-center font-bold">아직 무대가 비어 있어요. 첫 노래를 불러 주세요.</p>}
        <button type="button" className="btn plain" onClick={() => setMusic(!music)}>{music ? "배경음 끄기" : "배경음 켜기"}</button>
        {!me.verified ? <Gate /> : data.open && !me.admin ? <button className="btn line min-h-20! text-[1.2rem]" onClick={() => { stopSound(); hush(); setSinging(true); }}><Mic />나도 부르기</button> : null}
        {now && !now.own ? <Safety key={now.id} who={now.who} kind="entry" target={now.id} onBlocked={reload} /> : null}
        {data.mine.length ? (
          <section>
            <h2>내가 부른 노래</h2>
            {data.mine.map((e) => <div key={e.id} className="item"><p className="font-bold">{e.title}</p><p>{STATUS[e.status]}</p>{e.note ? <p className="rounded-xl bg-butter p-3">운영자: {e.note}</p> : null}<Confirm label="지우기" ask="이 노래를 지울까요?" yes="지울게요" onYes={async () => { await api("DELETE", `entries/${e.id}`); await reload(); }} /></div>)}
          </section>
        ) : null}
      </div>
    </>
  );
}
