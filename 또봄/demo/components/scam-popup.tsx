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
    <dialog ref={box} tabIndex={-1} aria-labelledby="scam-kind" aria-describedby="scam-text" onCancel={(e) => { e.preventDefault(); dismiss(); }} className="m-auto max-h-[92svh] w-[calc(100%-1.5rem)] max-w-[28rem] overflow-y-auto rounded-3xl bg-butter p-6 text-left text-umber shadow-none! outline-none! backdrop:bg-black/60">
      <div className="flex min-h-[min(380px,80svh)] flex-col">
        <p id="scam-kind" className="text-[max(19px,min(1.2rem,6vw))] font-bold">사기 조심 · {scam.kind}</p>
        <p id="scam-text" className="my-auto py-4 text-[max(24px,min(1.7rem,8.7vw))] leading-snug font-extrabold">{scam.text}</p>
        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn line grow px-3 text-[max(19px,min(1.05rem,5.4vw))]" onClick={hideToday}>오늘 하루 보지 않음</button>
          <button type="button" className="btn main grow px-3 text-[max(19px,min(1.05rem,5.4vw))]" onClick={dismiss}>확인</button>
        </div>
      </div>
    </dialog>
  );
}
