"use client";
import { useState } from "react";
import CardMaker from "@/components/card-maker";
import { useBackClose } from "@/components/ui";

// 사진 만들기는 아직 만드는 중이라 숨긴다. 다 만들면 true로 바꾼다.
const PHOTO_READY: boolean = false;

// 놀이방: 지금은 놀이가 하나라 들어오면 바로 솜뭉치 톡톡이 뜬다. '뒤로' 버튼은 두지 않고 아래 메뉴로 나간다.
// 사진 만들기를 보이면 큰 버튼 두 개로 놀이를 고르고, 솜뭉치 톡톡을 연 동안 휴대폰의 뒤로 가기를 누르면 고르는 화면으로 돌아온다.
// 솜뭉치 톡톡은 public/games/somtok.html 한 파일이며 화면 안의 창(iframe)으로 띄운다.
// 게임 배경이 화면 맨 위까지 이어진다. top은 맨 윗줄의 높이(px)다. 게임은 그 줄 오른쪽에 소리 버튼을 놓고 팝업은 그 아래에 띄운다.
// 치매를 막는다고 확인된 놀이가 아니므로 화면에 "치매 예방"이라고 쓰지 않는다.
const PLAYS = [
  { id: "somtok", label: "솜뭉치 톡톡", note: "같은 동물 셋 맞추기", color: "bg-sun text-ink active:bg-gold", d: "M6.5 10.5a3.2 3.2 0 1 1 4-4.2a10 10 0 0 1 7 0a3.2 3.2 0 1 1 4 4.2A9.5 9.5 0 1 1 6.5 10.5zM10.5 14v.6M17.5 14v.6M12 18.5q2 1.8 4 0" }, // 곰 얼굴
  { id: "photo", label: "사진 만들기", note: "내 마음대로 꾸미기", color: "bg-white text-umber active:bg-butter", d: "M4 5h20v18H4zM4 19l6-6 5 5 3-3 6 5M17 10.5a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0z" }, // 사진
] as const;

export default function Games() {
  const [play, setPlay] = useState<(typeof PLAYS)[number]["id"] | null>(PHOTO_READY ? null : "somtok");
  useBackClose(PHOTO_READY && play === "somtok", () => setPlay(null));
  if (play === "somtok") {
    return (
      // 하단 메뉴의 둥근 모서리(1.5rem) 뒤까지 놀이 화면의 맨 아래 색을 잇는다
      <div className="-mb-6 flex grow flex-col bg-[#ffd84d] pb-6">
        <h1 className="sr-only">솜뭉치 톡톡</h1>
        <iframe src="/games/somtok.html?top=76" title="솜뭉치 톡톡" className="min-h-[25.5rem] w-full grow border-0" />
      </div>
    );
  }
  if (play === "photo") return <CardMaker onClose={() => { setPlay(null); scrollTo(0, 0); }} />;
  // '뒤로'가 화면 위에 떠 있으므로 그 줄만큼 비우고 시작한다
  return (
    <div className="page grow gap-4! pt-[calc(max(56px,2.8rem)+1.75rem)]!">
      <h1>놀이방</h1>
      {PLAYS.map((g) => (
        <button key={g.id} onClick={() => setPlay(g.id)} className={`flex min-h-40 min-w-0 grow flex-col items-center justify-center gap-3 rounded-3xl px-4 py-4 text-center shadow-[0_2px_10px_rgb(84_80_69/.08)] ${g.color}`}>
          <svg width="88" height="88" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={g.d} /></svg>
          <span className="text-[max(19px,min(1.5rem,7.5vw))] leading-tight font-extrabold">{g.label}<span className="mt-1 block text-[max(19px,min(1.05rem,5.5vw))] font-normal">{g.note}</span></span>
        </button>
      ))}
    </div>
  );
}
