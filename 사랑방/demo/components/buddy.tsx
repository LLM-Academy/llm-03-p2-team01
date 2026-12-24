// 사랑방의 AI 캐릭터. 앱 아이콘의 집에 얼굴을 넣어 직접 그렸다. 정식 캐릭터가 정해지면 이 그림과 lib/options.ts의 BUDDY만 바꾼다.
export default function Buddy({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <ellipse cx="60" cy="112" rx="34" ry="5" fill="#2a2620" opacity=".15" />
      <path d="M46 96v13M74 96v13" stroke="#60584c" strokeWidth="7" strokeLinecap="round" />
      <path d="M24 72Q10 66 9 50M96 72q14 8 14 22" fill="none" stroke="#60584c" strokeWidth="7" strokeLinecap="round" />
      <path d="M80 14h12v22H80z" fill="#89734c" />
      <path d="M24 48 60 18l36 30v44q0 8-8 8H32q-8 0-8-8z" fill="#fff" stroke="#60584c" strokeWidth="3" />
      <path d="M13 53 60 13l47 40" fill="none" stroke="#bf3f17" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M40 62q5-7 10 0M70 62q5-7 10 0" fill="none" stroke="#2a2620" strokeWidth="4" strokeLinecap="round" />
      <circle cx="36" cy="73" r="6" fill="#f4a58a" /><circle cx="84" cy="73" r="6" fill="#f4a58a" />
      <path d="M50 73q10 13 20 0z" fill="#8f2f14" stroke="#2a2620" strokeWidth="3" strokeLinejoin="round" />
    </svg>
  );
}
