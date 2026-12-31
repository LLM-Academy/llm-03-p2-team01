"use client";
import { useEffect, useRef } from "react";
import { sharePlace } from "./place";
import PhotoForm from "./photo-form";
import ProfileForm from "./profile-form";
import type { Me } from "./shell";
import { api, useBackClose } from "./ui";

// 설정의 '내 정보 고치기' 팝업. 사진과 내 정보를 함께 고친다. 바깥을 잘못 눌러도 닫히지 않고, 닫기나 휴대폰 뒤로 가기로 닫는다.
export default function ProfilePopup({ me, onChange, onClose, onSaved }: { me: Me; onChange: () => void; onClose: () => void; onSaved: (note: string) => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const dismiss = useBackClose(true, onClose);
  useEffect(() => { const d = box.current; d?.showModal(); return () => d?.close(); }, []);
  return (
    <dialog ref={box} aria-labelledby="profile-title" onCancel={(e) => { e.preventDefault(); dismiss(); }} className="m-auto max-h-[92svh] w-[calc(100%-1.5rem)] max-w-lg overflow-x-hidden overflow-y-auto overscroll-contain rounded-3xl bg-cream p-4 text-left text-ink backdrop:bg-black/60">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="profile-title" className="text-[1.4rem]!">내 정보 고치기</h2>
          <button type="button" className="btn line" onClick={dismiss}>닫기</button>
        </div>
        <PhotoForm me={me} onSaved={onChange} />
        <ProfileForm me={me} action="저장하기" onSave={async (b, near, agree) => {
          await api("PATCH", "me", b);
          if (agree.share !== undefined) await (agree.share ? api("POST", "me/agree", { share: true }) : api("DELETE", "me/id"));
          if (agree.voice !== undefined) await api("POST", "me/speech", { on: agree.voice, all: agree.voice });
          const found = !near || await sharePlace(); onChange(); onSaved(found ? "저장했어요." : "저장했어요. 위치를 확인하지 못해 거리와 상관없이 소개해 드려요. 휴대폰 설정에서 또봄의 위치를 허용하신 뒤 이웃 소개를 껐다 다시 켜 주세요."); dismiss(); }} />
      </div>
    </dialog>
  );
}
