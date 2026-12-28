"use client";

// 게임방: 들어오면 바로 솜뭉치 톡톡이 뜬다. 게임은 public/games/somtok.html 한 파일이며 화면 안의 창(iframe)으로 띄운다.
// 맨 위 '뒤로'와 아래 메뉴로 언제든 나갈 수 있다. 치매를 막는다고 확인된 놀이가 아니므로 화면에 "치매 예방"이라고 쓰지 않는다.
export default function Games() {
  return (
    <div className="flex grow flex-col">
      <h1 className="sr-only">게임방</h1>
      <iframe src="/games/somtok.html" title="솜뭉치 톡톡" className="min-h-[32rem] w-full grow border-0" />
    </div>
  );
}
