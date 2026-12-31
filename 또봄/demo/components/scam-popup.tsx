"use client";
import { useEffect, useRef, useState } from "react";
import { SCAMS } from "@/lib/scams";
import { useBackClose } from "./ui";

// 홈에 들어올 때마다 뜨는 사기 조심 팝업. 날마다 한 가지씩 차례로 보여준다(한국 시각).
// '확인'은 이번만 닫고, '오늘 하루 보지 않음'은 이 기기에서 그날 하루 띄우지 않는다. 다음 날에는 다음 내용으로 다시 뜬다.
const CLOSED = "ttobom-scam-closed";
const dayNow = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
const closedToday = () => { try { return localStorage.getItem(CLOSED) === dayNow(); } catch { return false; } };

export default function ScamPopup() {
  const [open, setOpen] = useState(() => !closedToday());
  const [scam] = useState(() => SCAMS[(Date.parse(dayNow()) / 86_400_000) % SCAMS.length]);
  const box = useRef<HTMLDialogElement>(null);
  const dismiss = useBackClose(open, () => setOpen(false));
  useEffect(() => {
    const d = box.current;
    if (!open || !d) return;
    d.showModal();
    d.focus(); // 어느 버튼도 미리 고르지 않는다
    return () => d.close();
  }, [open]);
  if (!open) return null;
  const hideToday = () => { try { localStorage.setItem(CLOSED, dayNow()); } catch { /* 저장하지 못하면 이번에만 닫는다 */ } dismiss(); };
  return (
    <dialog ref={box} tabIndex={-1} aria-labelledby="scam-title scam-kind" aria-describedby="scam-text" onCancel={(e) => { e.preventDefault(); dismiss(); }} className="m-auto max-h-[92svh] w-[calc(100%-1.5rem)] max-w-[28rem] overflow-x-hidden overflow-y-auto rounded-[2rem] bg-white text-center text-umber shadow-none! outline-none! backdrop:bg-black/60">
      {/* 전화기를 지키는 방패. 봄이는 AI라고 적는 화면에만 쓰므로 여기에는 넣지 않는다 */}
      <div className="relative flex flex-col items-center gap-2 overflow-hidden bg-honey px-5 pt-4 pb-8">
        <svg aria-hidden="true" viewBox="0 0 96 104" className="w-[min(84px,12svh)]">
          <path d="M48 4c11 8 24 12 39 13v32c0 24-15 41-39 51C24 90 9 73 9 49V17C24 16 37 12 48 4z" fill="var(--color-sun)" stroke="#fff" strokeWidth="6" strokeLinejoin="round" />
          <path d="M48 10c10 6.5 21 10 33 11.5V49c0 20-12 34.5-33 44z" fill="var(--color-gold)" />
          <rect x="33" y="25" width="30" height="50" rx="6" fill="var(--color-umber)" />
          <rect x="37" y="32" width="22" height="32" rx="2" fill="#fff" />
          <circle cx="48" cy="69.5" r="2.5" fill="#fff" />
          <path d="M48 38v12M48 57v.1" stroke="var(--color-coral)" strokeWidth="5" strokeLinecap="round" />
        </svg>
        <p id="scam-title" className="rounded-full bg-coral px-4 py-1 text-[max(19px,min(1rem,5.2vw))] leading-snug font-bold text-white">사기 조심</p>
        <span aria-hidden="true" className="absolute -inset-x-[10%] top-[calc(100%-1.25rem)] h-20 rounded-[50%] bg-white" />
      </div>
      <div className="flex flex-col gap-2 px-5 pb-5">
        <p id="scam-kind" className="text-[max(19px,min(1.2rem,6vw))] leading-snug font-bold text-coral">{scam.kind}</p>
        <p id="scam-text" className="text-[max(24px,min(1.55rem,8vw))] leading-snug font-extrabold text-balance text-ink">{scam.text}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" className="btn line grow px-3 text-[max(19px,min(1.05rem,5.4vw))]" onClick={hideToday}>오늘 하루 보지 않음</button>
          <button type="button" className="btn main grow px-3 text-[max(19px,min(1.05rem,5.4vw))]" onClick={dismiss}>확인</button>
        </div>
      </div>
    </dialog>
  );
}
