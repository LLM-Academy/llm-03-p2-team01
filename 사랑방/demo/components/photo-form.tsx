"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";
import { OpenNote, type Me } from "./shell";
import { api, Confirm, Problem, useAction } from "./ui";

// 휴대전화에서 작게 다시 그려 보낸다. 이때 찍은 곳과 시각 정보가 빠진다.
async function shrink(file: File): Promise<Blob> {
  const bad = () => new Error("이 사진은 열 수 없어요. 다른 사진을 골라 주세요.");
  const img = await createImageBitmap(file).catch(() => { throw bad(); });
  const k = Math.min(1, 1000 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(img.width * k));
  c.height = Math.max(1, Math.round(img.height * k));
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, c.height);
  img.close();
  return new Promise((yes, no) => c.toBlob((b) => (b ? yes(b) : no(bad())), "image/jpeg", 0.85));
}

export default function PhotoForm({ me, onSaved }: { me: Me; onSaved: () => void }) {
  const [next, setNext] = useState<{ blob: Blob; url: string }>();
  const { busy, error, act } = useAction();
  const url = next?.url;
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const src = url ?? (me.photo ? `/api/media/${me.photo}` : "");
  const save = () => act(async () => {
    const res = await fetch("/api/photo", { method: "POST", body: next!.blob }).catch(() => null);
    if (!res?.ok) throw new Error((await res?.json().catch(() => null))?.error ?? "사진을 올리지 못했어요. 다시 눌러 주세요.");
    setNext(undefined);
    onSaved();
  });
  return (
    <section className="card">
      <h2>내 사진 <span className="text-[1rem] font-normal text-soft">(올리지 않아도 돼요)</span></h2>
      {src ? <img src={src} alt={next ? "고른 사진" : "지금 올라가 있는 내 사진"} className="aspect-square w-full rounded-2xl object-cover" /> : null}
      <p>{me.recommend ? "이웃 소개를 켠 이웃에게만 보여요." : "이웃 소개를 켜야 이웃에게 보여요."}</p>
      <OpenNote />
      <Problem text={error} />
      {next ? <button className="btn main" disabled={busy} onClick={save}>이 사진 올리기</button> : null}
      <label className="btn line cursor-pointer has-focus-visible:outline-4 has-focus-visible:outline-coral">{src ? "다른 사진 고르기" : "사진 고르기"}
        <input id="photo" type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) act(async () => { const blob = await shrink(f); setNext({ blob, url: URL.createObjectURL(blob) }); }); }} />
      </label>
      {next ? <button className="btn plain" disabled={busy} onClick={() => setNext(undefined)}>올리지 않을래요</button>
        : me.photo ? <Confirm label="사진 지우기" ask="내 사진을 지울까요?" yes="지울게요" onYes={async () => { await api("DELETE", "me/photo"); onSaved(); }} /> : null}
    </section>
  );
}
