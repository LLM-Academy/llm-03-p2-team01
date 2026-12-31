// 예시 이웃의 취미 이야기에 붙는 그림. 화분은 Gemini로 만든 사진(public/story/flower.webp)이고 장기판은 직접 그렸다. 실제로 찍은 사진이 아니다.
export default function HobbyPicture({ art }: { art: string }) {
  // 크게 볼 때 넓고 낮은 화면에서도 닫기 버튼 위에 통째로 들어가게 높이를 막는다.
  // eslint-disable-next-line @next/next/no-img-element
  if (art === "flower") return <img src="/story/flower.webp" alt="베란다에 놓인 꽃 화분들" width={1152} height={864} className="h-auto max-h-[calc(100dvh-6rem)] w-full object-contain" />;
  return (
    <svg viewBox="0 0 200 120" className="w-full" aria-hidden="true">
      <rect width="200" height="120" fill="#fff1c4" />
      <path d="M0 78h200v42H0z" fill="#cbb58c" /><path d="M42 14h116l18 88H24z" fill="#d9a55b" stroke="#89734c" strokeWidth="3" />
      <path d="M39 32h122M36 50h128M32 68h136M28 86h144M61 14 49 102M80 14l-6 88M100 14v88M120 14l6 88M139 14l12 88" stroke="#89734c" strokeWidth="1.5" />
      {[[100, 32, "#bf3f17"], [77, 50, "#2f7d5b"], [126, 68, "#bf3f17"], [54, 86, "#2f7d5b"], [100, 86, "#2f7d5b"]].map(([x, y, c]) => <g key={`${x}${y}`}><ellipse cx={x} cy={Number(y) + 3} rx="12" ry="9" fill="#89734c" /><ellipse cx={x} cy={y} rx="12" ry="9" fill="#fff8e6" stroke={c as string} strokeWidth="2.5" /><path d={`M${Number(x) - 5} ${y}h10M${x} ${Number(y) - 4}v8`} stroke={c as string} strokeWidth="2" /></g>)}
    </svg>
  );
}
