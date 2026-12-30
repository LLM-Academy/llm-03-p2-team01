"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="page">
      <h1>화면을 열지 못했어요</h1>
      <p role="alert">잠시 뒤에 다시 눌러 주세요. 쓰시던 내용은 지워졌을 수 있어요.</p>
      <button className="btn main big" onClick={reset}>다시 열기</button>
    </div>
  );
}
