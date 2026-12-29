"use client";
import { useEffect, useRef, useState } from "react";
import { BRUSHES, COLORS, drawCard, drawSticker, find, findGrip, FRAMES, loadFont, SIZE, STICKERS, stretch, type Card, type Grip, type Piece, type Sticker } from "@/lib/card";
import { shrink } from "@/lib/shrink";
import { useBack, useDraft } from "./shell";
import { Problem, useAction, useBackClose } from "./ui";

// 사진 만들기: 빈 종이에서 시작해 색을 칠하고 글, 배경, 그림, 테두리를 마음대로 놓는다. 도구를 칸으로 나누지 않고 한 화면에 모두 펼쳐 둔다.
// 고른 사진과 쓴 글은 기기에만 있고 서버나 AI로 보내지 않는다.
// 색이나 지우개를 고르면 종이를 문질러 칠하거나 칠한 것을 지운다. 붙인 것을 톡 누르면 칠하기가 꺼지고, 그것을 끌어 옮기거나 둘레의 손잡이를 끌어 늘이고 줄일 수 있다.
const BLANK: Card = { color: "#ffffff", photo: null, frame: "none", items: [] };
const CELLS = "grid grid-cols-4 gap-[3px] min-[350px]:grid-cols-8"; // 여덟 개를 한 줄에 놓고, 아주 좁은 화면에서는 두 줄로 나눈다
const cell = (on: boolean) => `grid h-[max(48px,2.4rem)] min-w-0 cursor-pointer place-items-center rounded-xl border-2 ${on ? "border-bark bg-honey ring-2 ring-bark" : "border-line bg-white"}`;
const ERASER = "eraser";
// 붓은 종이 바로 아래, 고치기는 그림 바로 아래에 같은 모양의 한 줄로 놓는다
const BLOCK = "grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(3.1rem,100%),1fr))] gap-1 rounded-2xl bg-butter p-px";
const press = (on: boolean) => `${cell(on)} border-wheat h-auto! min-h-[max(48px,2.4rem)] px-0 text-center font-bold text-umber disabled:opacity-55`;
// 확대하면 하단 메뉴까지 덮어 화면을 꽉 채운다. 가로로 넓은 화면에서는 종이를 왼쪽에, 도구를 오른쪽에 놓는다
const FULL = "fixed inset-0 z-50 flex flex-col gap-1.5 overflow-auto overscroll-contain bg-cream p-1 landscape:grid landscape:grid-cols-[auto_18rem] landscape:grid-rows-[repeat(8,auto)_1fr] landscape:justify-center landscape:gap-x-3 landscape:[&>*]:col-start-2";
const inside = (n: number) => Math.min(SIZE, Math.max(0, n));

function StickerArt({ id }: { id: Sticker }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current!.getContext("2d")!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, 140, 140);
    g.translate(70, 70);
    drawSticker(g, id);
  }, [id]);
  return <canvas ref={ref} width={140} height={140} aria-hidden="true" className={`size-[34px] rounded-lg ${id === "spark" ? "bg-wheat" : ""}`} />;
}
const Colors = ({ now, onPick }: { now?: string; onPick: (c: string) => void }) => (
  <div className={CELLS}>
    {COLORS.map((c) => <button key={c.id} aria-label={c.label} aria-pressed={now === c.id} className={cell(now === c.id)} onClick={() => onPick(c.id)}><span aria-hidden="true" className="size-[30px] rounded-full border-2 border-wheat" style={{ background: c.id }} /></button>)}
  </div>
);
export default function CardMaker({ onClose }: { onClose: () => void }) {
  // past는 되돌리기에 쓴다. 이어서 쓴 글이나 한 번 끈 것은 tag가 같아 한 번에 되돌아간다
  const [{ card, past }, setWork] = useState<{ card: Card; past: Card[]; tag: string }>({ card: BLANK, past: [], tag: "" });
  const [chosen, setChosen] = useState<number>();
  const [brush, setBrush] = useState<string>(); // 칠할 색이나 지우개
  const [width, setWidth] = useState<number>(24);
  const [big, setBig] = useState(false);
  const [saved, setSaved] = useState(false);
  const [font, setFont] = useState(false);
  const { busy, error, act } = useAction();
  const view = useRef<HTMLCanvasElement>(null);
  const write = useRef<HTMLTextAreaElement>(null);
  const drag = useRef<{ kind: "move"; id: number; dx: number; dy: number; tag: string } | { kind: "size"; grip: Grip; from: Piece; x: number; y: number; tag: string } | { kind: "paint"; x: number; y: number; hit?: number; tag: string; id?: number } | null>(null);
  const item = card.items.find((t): t is Piece => t.id === chosen && t.kind !== "stroke");
  const text = item?.kind === "text" ? item : undefined;
  const painted = card.items.some((t) => t.kind === "stroke" && t.color);
  const blank = !card.photo && card.color === BLANK.color && card.frame === "none" && !card.items.length;

  const change = (edit: (c: Card) => Card, tag = "") => {
    setWork((w) => ({ card: edit(w.card), past: tag && tag === w.tag ? w.past : [...w.past, w.card].slice(-30), tag }));
    setSaved(false);
  };
  const fix = (edit: (t: Piece) => Piece, id = chosen, tag = "") => change((c) => ({ ...c, items: c.items.map((t) => (t.id === id && t.kind !== "stroke" ? edit(t) : t)) }), tag);
  const drop = (id = chosen, tag = "") => { change((c) => ({ ...c, items: c.items.filter((t) => t.id !== id) }), tag); setChosen(undefined); };
  const nextId = Math.max(0, ...card.items.map((t) => t.id)) + 1;
  const add = (make: (spot: { id: number; x: number; y: number; turn: number; sx: number; sy: number }) => Piece, tag = "") => {
    const step = ((nextId - 1) % 4) * 60; // 새로 붙인 것이 앞의 것을 꼭 덮지 않게 조금씩 비껴 놓는다
    change((c) => ({ ...c, items: [...c.items, make({ id: nextId, x: SIZE / 2 + step, y: SIZE / 2 + step, turn: 0, sx: 1, sy: 1 })] }), tag);
    setChosen(nextId);
    setBrush(undefined);
  };
  // 쓰기 시작하면 종이에 글이 생기고, 다 지우면 없어진다
  const type = (v: string) => {
    if (!text) { if (v) add((s) => ({ ...s, kind: "text", text: v, color: "#e0202c", size: 130 }), `text${nextId}`); }
    else if (v) fix((t) => ({ ...t, text: v }) as Piece, text.id, `text${text.id}`);
    else drop(text.id, `text${text.id}`);
  };
  const undo = () => { setWork((w) => ({ card: w.past.at(-1) ?? w.card, past: w.past.slice(0, -1), tag: "" })); setChosen(undefined); setSaved(false); };

  useBack(true, onClose);
  const shrinkBack = useBackClose(big, () => setBig(false)); // 휴대폰 뒤로 가기도 확대만 닫는다
  useEffect(() => {
    if (!big) return;
    document.documentElement.style.overflow = "hidden"; // 뒤의 화면이 함께 움직이지 않게 한다
    return () => { document.documentElement.style.overflow = ""; };
  }, [big]);
  useDraft(!blank && !saved);
  useEffect(() => { let on = true; loadFont().then(() => { if (on) setFont(true); }); return () => { on = false; }; }, []);
  useEffect(() => { if (font) drawCard(view.current!.getContext("2d")!, card, chosen); }, [card, chosen, font]);

  const spot = (e: React.PointerEvent<HTMLCanvasElement>) => { const r = e.currentTarget.getBoundingClientRect(); return [((e.clientX - r.left) * SIZE) / r.width, ((e.clientY - r.top) * SIZE) / r.height]; };
  const stroke = (x: number, y: number) => {
    const d = drag.current;
    if (d?.kind !== "paint" || !brush || (brush === ERASER && !painted)) return;
    if (d.id === undefined) { const id = (d.id = nextId), points = [d.x, d.y, x, y]; return change((c) => ({ ...c, items: [...c.items, { id, kind: "stroke", color: brush === ERASER ? null : brush, width, points }] }), d.tag); }
    const { id, tag } = d;
    change((c) => ({ ...c, items: c.items.map((t) => (t.id === id && t.kind === "stroke" ? { ...t, points: [...t.points, x, y] } : t)) }), tag);
  };
  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (drag.current) return; // 다른 손가락이 함께 닿아도 먼저 닿은 것만 따른다
    const [x, y] = spot(e), hit = find(e.currentTarget.getContext("2d")!, card.items, x, y);
    if (brush) {
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { kind: "paint", x, y, hit: hit?.id, tag: `paint${e.timeStamp}` };
      if (!hit) stroke(x, y);
      return;
    }
    const grip = item && findGrip(e.currentTarget.getContext("2d")!, item, x, y);
    if (grip) {
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { kind: "size", grip, from: item, x, y, tag: `size${e.timeStamp}` };
      return;
    }
    setChosen(hit?.id);
    if (!hit) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { kind: "move", id: hit.id, dx: hit.x - x, dy: hit.y - y, tag: `drag${e.timeStamp}` };
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    if (!d) return;
    const [x, y] = spot(e);
    if (d.kind === "paint") {
      // 붙인 것 위에서는 문질러야 칠한다. 톡 누르면 그것을 고른다
      if (d.id === undefined && Math.hypot(x - d.x, y - d.y) < 30) return;
      return stroke(x, y);
    }
    if (d.kind === "size") { const next = stretch(e.currentTarget.getContext("2d")!, d.from, d.grip, x - d.x, y - d.y); return fix(() => next, d.from.id, d.tag); }
    fix((t) => ({ ...t, x: inside(x + d.dx), y: inside(y + d.dy) }), d.id, d.tag);
  };
  const up = () => {
    const d = drag.current;
    drag.current = null;
    if (d?.kind === "paint" && d.id === undefined && d.hit !== undefined) { setBrush(undefined); setChosen(d.hit); }
  };
  const cancel = () => { drag.current = null; };

  const save = () => act(async () => {
    const c = document.createElement("canvas");
    c.width = c.height = SIZE;
    drawCard(c.getContext("2d")!, card);
    const blob = await new Promise<Blob | null>((yes) => c.toBlob(yes, "image/jpeg", 0.92));
    if (!blob) throw new Error("그림을 저장하지 못했어요. 다시 눌러 주세요.");
    const url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = "또봄-사진.jpg"; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    setChosen(undefined);
    setSaved(true);
  });
  const size = (k: number) => fix((t) => ({ ...t, size: Math.min(t.kind === "text" ? 360 : 1500, Math.max(t.kind === "text" ? 50 : 90, t.size * k)) }));
  const tool = (label: string, onClick: () => void) => <button key={label} className={press(false)} disabled={!item} onClick={onClick}>{label}</button>;
  const said = card.items.map((t) => (t.kind === "stroke" ? "" : t.kind === "text" ? t.text.trim() : STICKERS.find((s) => s.id === t.sticker)!.label)).concat(painted ? "색칠" : "").filter(Boolean).join(", ");

  return (
    <div className={big ? FULL : "page grow gap-1.5! px-3! pt-2! pb-1!"} {...(big ? { role: "dialog", "aria-modal": true, "aria-label": "사진 크게 보기" } : {})}>
      <h1 className="sr-only">사진 만들기</h1>
      {/* 첫 칸은 화면 위에 떠 있는 '뒤로'의 자리다 */}
      <div className="flex flex-wrap justify-end gap-1">
        {big ? null : <span aria-hidden="true" className="mr-auto h-[max(56px,2.8rem)] w-[6.1rem]" />}
        <button className={`btn line ${big ? "mr-auto px-4!" : "px-1!"}`} onClick={() => { if (big) shrinkBack(); else setBig(true); }}>{big ? "축소" : "확대"}</button>
        <button className="btn line px-1!" disabled={!past.length} onClick={undo}>되돌리기</button>
        <button className="btn main border-2 border-bark px-1!" disabled={busy || !font || blank} onClick={save}>저장</button>
      </div>
      <Problem text={error} />
      {saved ? <p role="status">저장했어요. 휴대폰의 사진첩이나 ‘다운로드’에서 찾아보세요.</p> : null}
      <div className={`relative self-center ${big ? "w-[min(100%,max(14rem,calc(100dvh-13.5rem)))] landscape:col-start-1! landscape:row-[1/span_9] landscape:w-[min(calc(100vw-20rem),calc(100dvh-.5rem))]" : "w-full max-w-[max(13.5rem,calc(100svh-28.2rem))]"}`}>
        <canvas ref={view} width={SIZE} height={SIZE} role="img" aria-label={`만드는 사진: ${said || "빈 종이"}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}
          className={`aspect-square w-full rounded-lg border-2 border-wheat bg-white ${item || brush ? "touch-none" : ""}`} />
        {blank ? <p className="pointer-events-none absolute inset-0 grid place-items-center p-3 text-center text-soft">색을 골라 손가락으로 칠해 보세요</p> : null}
      </div>
      <div role="group" aria-label="붓" className={BLOCK}>
        {BRUSHES.map((b) => <button key={b.id} aria-pressed={width === b.id} className={press(width === b.id)} onClick={() => setWidth(b.id)}>{b.label}</button>)}
        <button aria-pressed={brush === ERASER} className={press(brush === ERASER)} disabled={!painted} onClick={() => { setBrush(ERASER); setChosen(undefined); }}>지우개</button>
      </div>
      {big ? null : <div role="group" aria-label="글" className="flex flex-wrap gap-1.5">
        <textarea ref={write} rows={1} maxLength={60} aria-label="쓸 글" placeholder="여기에 글을 쓰세요" className="field min-w-0 flex-[99_1_7rem] min-h-[max(48px,2.4rem)]! resize-none px-3! py-1!" value={text?.text ?? ""} onChange={(e) => type(e.target.value)} />
        {text ? <button className="btn line min-h-[max(48px,2.4rem)]! grow px-2!" onClick={() => { setChosen(undefined); write.current?.focus(); }}>새 글</button> : null}
      </div>}
      {text ? <div role="group" aria-label="글자 색"><p aria-hidden="true" className="font-bold">글자 색</p><Colors now={text.color} onPick={(color) => fix((t) => ({ ...t, color }) as Piece)} /></div> : null}
      <div role="group" aria-label="색" className="flex flex-col gap-1.5">
        {text ? <p aria-hidden="true" className="font-bold">칠할 색</p> : null}
        <Colors now={brush} onPick={(color) => { setBrush(color); setChosen(undefined); }} />
        {big ? null : <div className="grid grid-cols-2 gap-1.5">
          <label className={`${cell(!!card.photo)} font-bold whitespace-nowrap has-focus-visible:outline-4 has-focus-visible:outline-coral`}>내 사진
            <input id="card-photo" type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) act(async () => { const photo = await createImageBitmap(await shrink(f)); change((c) => ({ ...c, photo })); }); }} />
          </label>
          <button className={`${cell(false)} font-bold whitespace-nowrap disabled:opacity-55`} disabled={!brush || brush === ERASER} onClick={() => { if (brush) change((c) => ({ ...c, color: brush, photo: null })); }}>채우기</button>
        </div>}
      </div>
      <div role="group" aria-label="그림" className={CELLS}>{STICKERS.map((s) => <button key={s.id} aria-label={s.label} className={cell(false)} onClick={() => add((at) => ({ ...at, kind: "sticker", sticker: s.id, size: 300 }))}><StickerArt id={s.id} /></button>)}</div>
      <div role="group" aria-label="고른 것 고치기" className={BLOCK}>
        {tool("크게", () => size(1.25))}{tool("작게", () => size(0.8))}{tool("돌리기", () => fix((t) => ({ ...t, turn: (t.turn + 15) % 360 })))}{tool("지우기", () => drop())}
      </div>
      {big ? null : <div role="group" aria-label="테두리" className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
        <p aria-hidden="true" className="flex-[0_0_3rem] font-bold whitespace-nowrap">테두리</p>
        <div className="grid min-w-0 flex-[1_1_10rem] grid-cols-[repeat(auto-fit,minmax(min(3.4rem,100%),1fr))] gap-1.5">{FRAMES.map((f) => <button key={f.id} aria-pressed={card.frame === f.id} className={`${cell(card.frame === f.id)} h-auto! min-h-[max(48px,2.4rem)] font-bold`} onClick={() => change((c) => ({ ...c, frame: f.id }))}>{f.label}</button>)}</div>
      </div>}
    </div>
  );
}
