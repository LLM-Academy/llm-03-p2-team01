"use client";
import ProfileForm from "@/components/profile-form";
import { api } from "@/components/ui";

export default function Onboarding() {
  return (
    <div className="page">
      <h1>처음 오셨어요?</h1>
      <p>온기마실은 만 65세 이상 어르신의 사랑방이에요. 사진, 실명, 상세 주소는 묻지 않아요.</p>
      <ProfileForm join action="사랑방 들어가기" onSave={async (b) => { await api("POST", "members", b); location.assign("/"); }} />
    </div>
  );
}
