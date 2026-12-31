"use client";
import { useEffect, useRef, useState } from "react";
import { blur, KMS, kmName } from "@/lib/near";
import type { Me } from "./shell";
import { api, Problem, useAction } from "./ui";

// 위치는 앱을 처음 시작할 때 한 번만 여쭙는다(사용자가 2026-12-31에 요청). 대답은 이 기기에 적어 두고, 거절하셔도 다시 여쭙지 않는다. 바꾸는 곳은 설정이다.
const KEY = "ttobom-place";
export const placeAnswer = () => { try { return localStorage.getItem(KEY); } catch { return "no"; } };
export const savePlace = (v: "yes" | "no" | null) => { try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch {} };

type Found = { lat: number; lng: number } | "denied" | "failed";
// 정확한 좌표는 여기서 바로 뭉뚱그린다.
const locate = () => new Promise<Found>((done) => {
  if (!navigator.geolocation) return done("failed");
  navigator.geolocation.getCurrentPosition((p) => done(blur({ lat: p.coords.latitude, lng: p.coords.longitude })), (e) => done(e.code === 1 ? "denied" : "failed"), { maximumAge: 600_000, timeout: 10_000 });
});

// 허용하신 뒤에는 앱을 열 때마다 조용히 새로 고친다. 허락 창이 다시 뜰 상황이면 부르지 않고 저장된 위치를 그대로 쓴다.
// 이웃 소개를 켠 회원의 위치만 보낸다.
export function usePlaceRefresh(me: Me | null | undefined, answered: boolean, refresh: () => void) {
  const id = me && !me.admin && me.recommend ? me.id : 0;
  const done = useRef(0);
  useEffect(() => {
    if (!id || !answered || done.current === id || placeAnswer() !== "yes") return;
    done.current = id;
    (async () => {
      const allowed = await navigator.permissions?.query({ name: "geolocation" }).catch(() => null);
      if (allowed?.state !== "granted") return;
      const spot = await locate();
      if (typeof spot === "string" || placeAnswer() !== "yes") return;
      await api("POST", "me/spot", spot);
      refresh();
    })().catch(() => {}); // 못 받아도 저장된 위치로 이어 간다
  }, [id, answered, refresh]);
}

export function PlaceAsk({ onDone }: { onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const answer = (v: "yes" | "no") => { savePlace(v); onDone(); };
  return (
    <div className="page grow justify-center">
      <div className="card">
        <h1>가까운 이웃을 찾아 드릴까요?</h1>
        <p>위치를 허용하시면 가까이 사시는 이웃을 소개해 드려요.</p>
        <p>정확한 위치는 저장하지 않고, 이웃에게는 “5km 안”처럼만 보여요. 지금 한 번만 여쭤보고, 앱을 여실 때 위치를 새로 고쳐요. 설정에서 언제든 끌 수 있어요.</p>
        <button className="btn main big" disabled={busy} onClick={async () => { setBusy(true); answer((await locate()) === "denied" ? "no" : "yes"); }}>{busy ? "위치를 확인하고 있어요" : "위치 허용하기"}</button>
        <button className="btn line" disabled={busy} onClick={() => answer("no")}>허용하지 않을래요</button>
      </div>
    </div>
  );
}

// 설정의 '가까운 이웃 찾기'
export function PlaceSettings({ me, refresh }: { me: Me; refresh: () => void }) {
  const { busy, error, act } = useAction();
  const [note, setNote] = useState("");
  const turnOn = () => act(async () => {
    setNote("");
    const spot = await locate();
    if (typeof spot === "string") return setNote(spot === "denied" ? "휴대폰 설정에서 또봄의 위치를 허용하신 뒤 다시 눌러 주세요." : "지금은 위치를 찾지 못했어요. 조금 뒤에 다시 눌러 주세요.");
    await api("POST", "me/spot", spot);
    savePlace("yes");
    refresh();
  });
  const turnOff = () => act(async () => { savePlace("no"); await api("POST", "me/spot", { on: false }); refresh(); });
  const pick = (km: number) => act(async () => { await api("POST", "me/spot", { km }); refresh(); });
  return (
    <>
      {me.near === null ? (
        <><p>위치를 켜시면 가까운 이웃을 소개해 드려요. 정확한 위치는 저장하지 않아요.</p><button className="btn main" disabled={busy} onClick={turnOn}>위치 켜기</button></>
      ) : (
        <>
          <p>어디까지 찾아 드릴까요?</p>
          <div role="group" aria-label="찾는 거리" className="grid grid-cols-[repeat(auto-fit,minmax(min(6.5rem,100%),1fr))] gap-3">{KMS.map((k) => <button key={k} className={`btn px-2! ${me.near === k ? "main" : "line"}`} aria-pressed={me.near === k} disabled={busy} onClick={() => pick(k)}>{kmName(k)}</button>)}</div>
          <button className="btn line" disabled={busy} onClick={turnOff}>위치 끄고 지우기</button>
        </>
      )}
      <Problem text={error || note} />
    </>
  );
}
