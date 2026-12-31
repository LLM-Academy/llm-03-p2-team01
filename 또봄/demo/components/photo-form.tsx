"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { cut, keep, push, side, START, type View } from "@/lib/crop";
import { shrink } from "@/lib/shrink";
import type { Me } from "./shell";
import { api, Confirm, Problem, useAction } from "./ui";

// 고른 사진을 네모 안에서 움직인다. 손가락으로 밀어 옮기고, 두 손가락으로 벌리거나 오므려 크기를 바꾼다.
function Cropper({ img, view, onChange, busy }: { img: HTMLImageElement; view: View; onChange: (next: (v: View) => View) => void; busy: boolean }) {
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const size = { w: img.naturalWidth, h: img.naturalHeight };
  const s = side(size, view.zoom);
  // 손가락들의 가운데와, 두 손가락 사이의 거리
  const grip = () => {
    const [a, b = a] = [...fingers.current.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, far: Math.hypot(a.x - b.x, a.y - b.y) };
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (busy || !fingers.current.has(e.pointerId)) return;
    const wide = e.currentTarget.clientWidth;
    const old = grip();
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const now = grip();
    const grow = old.far && now.far ? now.far / old.far : 1;
    onChange((v) => push(size, keep(size, { ...v, zoom: v.zoom * grow }), (now.x - old.x) / wide, (now.y - old.y) / wide));
  };
  const drop = (e: PointerEvent) => { fingers.current.delete(e.pointerId); };
  // 컴퓨터에서는 마우스 휠로 크기를 바꾼다. 이때 창이 함께 내려가지 않게 한다
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      if (!busy) onChange((v) => keep({ w: img.naturalWidth, h: img.naturalHeight }, { ...v, zoom: v.zoom * Math.exp(-e.deltaY / 500) }));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [img, busy, onChange]);
  return (
    <>
      <p>사진을 밀어 얼굴을 가운데에 맞춰 주세요. 두 손가락으로 벌리면 커져요.</p>
      <div ref={box} data-crop className="relative mx-auto aspect-square w-full max-w-[45svh] cursor-grab touch-none overflow-hidden rounded-2xl border border-black bg-white select-none active:cursor-grabbing"
        onPointerDown={(e) => { if (fingers.current.size > 1) return; e.currentTarget.setPointerCapture(e.pointerId); fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); }}
        onPointerMove={move} onPointerUp={drop} onPointerCancel={drop} onLostPointerCapture={drop}>
        <img src={img.src} alt="고른 사진" draggable={false} className="absolute max-w-none"
          style={{ width: `${(size.w / s) * 100}%`, height: `${(size.h / s) * 100}%`, left: `${(0.5 - (view.x * size.w) / s) * 100}%`, top: `${(0.5 - (view.y * size.h) / s) * 100}%` }} />
      </div>
    </>
  );
}

export default function PhotoForm({ me, onSaved }: { me: Me; onSaved: () => void }) {
  const [next, setNext] = useState<HTMLImageElement>();
  const [view, setView] = useState(START);
  const { busy, error, act } = useAction();
  const url = next?.src;
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const choose = (f: File) => act(async () => {
    const img = new Image();
    img.src = URL.createObjectURL(await shrink(f, 2400)); // 확대해서 잘라도 흐려지지 않게 넉넉히 남긴다
    await img.decode();
    setView(START);
    setNext(img);
  });
  const save = () => act(async () => {
    const res = await fetch("/api/photo", { method: "POST", body: await cut(next!, view) }).catch(() => null);
    if (!res?.ok) throw new Error((await res?.json().catch(() => null))?.error ?? "사진을 올리지 못했어요. 다시 눌러 주세요.");
    setNext(undefined);
    onSaved();
  });
  return (
    <section className="card">
      <h2>내 사진 <span className="text-[1rem] font-normal text-soft">(올리지 않아도 돼요)</span></h2>
      {next ? <Cropper img={next} view={view} onChange={setView} busy={busy} />
        : me.photo ? <img src={`/api/media/${me.photo}`} alt="지금 올라가 있는 내 사진" className="aspect-square w-full rounded-2xl border border-black object-cover" /> : null}
      <p>{me.recommend ? "이웃 소개를 켠 이웃에게만 보여요." : "이웃 소개를 켜야 이웃에게 보여요."}</p>
      <Problem text={error} />
      {next ? <button className="btn main big" disabled={busy} onClick={save}>이 사진 올리기</button> : null}
      <label className="btn line cursor-pointer has-focus-visible:outline-4 has-focus-visible:outline-coral">{next || me.photo ? "다른 사진 고르기" : "사진 고르기"}
        <input id="photo" type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) choose(f); }} />
      </label>
      {next ? <button className="btn plain" disabled={busy} onClick={() => setNext(undefined)}>올리지 않을래요</button>
        : me.photo ? <Confirm label="사진 지우기" ask="내 사진을 지울까요?" yes="지울게요" onYes={async () => { await api("DELETE", "me/photo"); onSaved(); }} /> : null}
    </section>
  );
}
