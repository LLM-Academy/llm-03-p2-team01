// 또봄의 AI 캐릭터 봄이. 로고와 같은 웃는 꽃이다. 화면에는 늘 AI라고 적는다.
// BuddyFace는 가입 화면과 홈 버튼에 쓰는 꽃 얼굴이고, 대화 화면은 꽃밭 그림(bomi-scene.webp) 위에서 봄이(bomi-flower.webp)가 흔들린다(app/buddy/page.tsx).
// 그림을 바꿀 때는 public/character의 파일과 lib/options.ts의 BUDDY를 바꾼다. 원본은 또봄/character/의 bomi.png와 bomi_background.png이고, 또봄/design/logo/render_logo.mjs가 웹용 그림을 만든다.
export function BuddyFace({ className = "" }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/character/bomi-face.webp" alt="" width={480} height={480} className={className} />;
}
