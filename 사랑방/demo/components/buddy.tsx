// 사랑방의 AI 캐릭터. 스윗·다정형 할머니를 동그라미 안에 넣었다. 같은 할머니 그림을 쓰는 가상 이웃과 헷갈리지 않게 노란 테두리는 방이에게만 쓰고, 화면에 AI라고 적는다.
// 그림을 바꿀 때는 public/character의 파일과 lib/options.ts의 BUDDY를 바꾼다. 원본은 사랑방/design/character/할무니.webp다.
export default function Buddy({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <clipPath id="buddy-round"><circle cx="60" cy="60" r="56" /></clipPath>
      <g clipPath="url(#buddy-round)">
        <path d="M0 0h120v120H0z" fill="#fff1c4" />
        <image href="/character/grandma.webp" x="14" y="16" width="92" height="155" />
      </g>
      <circle cx="60" cy="60" r="56" fill="none" stroke="#ffbc00" strokeWidth="6" />
    </svg>
  );
}
