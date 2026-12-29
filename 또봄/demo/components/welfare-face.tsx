// 복지 소식 알리미의 확성기 그림. 사람으로 보이지 않게 얼굴 대신 쓴다.
export default function WelfareFace({ className }: { className: string }) {
  return (
    <span className={`grid shrink-0 place-items-center rounded-[38%] bg-sun text-ink ${className}`}>
      <svg width="62%" height="62%" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d="M4 11v6h4l10 5V6L8 11zM8 17l2 6h3l-1.5-4.5M22 10.5a5 5 0 0 1 0 7" /></svg>
    </span>
  );
}
