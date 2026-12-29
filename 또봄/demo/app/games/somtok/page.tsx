"use client";

// 놀이방의 게임하기: 들어오면 바로 솜뭉치 톡톡이 뜬다. 게임은 public/games/somtok.html 한 파일이며 화면 안의 창(iframe)으로 띄운다.
// 게임 배경이 화면 맨 위까지 이어지고 '뒤로'는 그 위에 뜬다. top은 '뒤로' 줄의 높이(px)다. 게임은 그 줄 오른쪽에 소리 버튼을 놓고 팝업은 그 아래에 띄운다.
// 맨 위 '뒤로'와 아래 메뉴로 언제든 나갈 수 있다. 치매를 막는다고 확인된 놀이가 아니므로 화면에 "치매 예방"이라고 쓰지 않는다.
export default function Somtok() {
  return (
    <div className="flex grow flex-col">
      <h1 className="sr-only">게임하기</h1>
      <iframe src="/games/somtok.html?top=76" title="솜뭉치 톡톡" className="min-h-[25.5rem] w-full grow border-0" />
    </div>
  );
}
