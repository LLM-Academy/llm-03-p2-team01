// 또봄의 AI 캐릭터. 로고와 같은 웃는 꽃을 동그라미 안에 넣었다. 사람 그림을 쓰는 이웃과 헷갈리지 않게 노란 테두리는 봄이에게만 쓰고, 화면에 AI라고 적는다.
// 가입 화면과 홈 버튼에는 테두리와 줄기 없이 꽃 얼굴만 크게 보여주는 BuddyFace를 쓴다.
// 그림을 바꿀 때는 public/character의 파일과 lib/options.ts의 BUDDY를 바꾼다. 원본은 또봄/character/bomi.png이고, bomi.webp와 bomi-face.webp는 또봄/design/logo/render_logo.mjs가 만든다.
export default function Buddy({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <clipPath id="buddy-round"><circle cx="60" cy="60" r="56" /></clipPath>
      <g clipPath="url(#buddy-round)">
        <path d="M0 0h120v120H0z" fill="#fff1c4" />
        <image href="/character/bomi.webp" x="-6" y="4" width="132" height="132" />
      </g>
      <circle cx="60" cy="60" r="56" fill="none" stroke="#ffbc00" strokeWidth="6" />
    </svg>
  );
}

export function BuddyFace({ className = "" }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/character/bomi-face.webp" alt="" width={480} height={480} className={className} />;
}
