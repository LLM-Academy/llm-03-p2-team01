// 사랑방의 AI 캐릭터. 스윗·다정형 할머니를 앱 아이콘의 집 안에 넣었다. 같은 할머니 그림을 쓰는 가상 이웃과 헷갈리지 않게 지붕은 방이에게만 쓴다.
// 그림을 바꿀 때는 public/character의 파일과 lib/options.ts의 BUDDY를 바꾼다. 원본은 사랑방/design/character/할무니.webp다.
export default function Buddy({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <clipPath id="buddy-house"><path d="M60 12 108 54v52q0 10-10 10H22q-10 0-10-10V54z" /></clipPath>
      <g clipPath="url(#buddy-house)">
        <path d="M0 0h120v120H0z" fill="#fff8e6" />
        <image href="/character/grandma.webp" x="21" y="29" width="78" height="131" />
      </g>
      <path d="M84 13h12v18H84z" fill="#89734c" />
      <path d="M12 54v52q0 10 10 10h76q10 0 10-10V54" fill="none" stroke="#60584c" strokeWidth="3" />
      <path d="M7 56 60 9l53 47" fill="none" stroke="#bf3f17" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
