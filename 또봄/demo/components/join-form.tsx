"use client";
import { useState } from "react";
import ProfileForm from "./profile-form";
import type { Me } from "./shell";
import { api } from "./ui";

// 말로 가입할 수 없는 기기에서 글로 적어 가입하는 화면. 실제 사용자를 받는 서버에서만, 봄이가 알아듣지 못했을 때 보인다.
export default function JoinForm({ onDone }: { onDone: () => void }) {
  const [old, setOld] = useState(false);
  return (
    <div className="page">
      <h1>글로 적어 주세요</h1>
      <label className="flex items-start gap-3 font-bold"><input id="over65" type="checkbox" className="mt-1 size-7 shrink-0 accent-bark" checked={old} onChange={(e) => setOld(e.target.checked)} /><span>저는 만 65세 이상이에요.</span></label>
      <ProfileForm me={{} as Me} joining action="다 적었어요" onSave={async (b) => { await api("POST", "members", { ...b, over65: old }); onDone(); }} />
    </div>
  );
}
