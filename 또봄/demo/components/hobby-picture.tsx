// 예시 이웃의 취미 이야기에 붙는 사진(public/story). Gemini로 만들었으며 실제로 찍은 사진이 아니다.
const ALT: Record<string, string> = { flower: "베란다에 놓인 꽃 화분들", janggi: "거실 탁자에 펴 놓은 장기판" };
export default function HobbyPicture({ art }: { art: string }) {
  // 크게 볼 때 넓고 낮은 화면에서도 닫기 버튼 위에 통째로 들어가게 높이를 막는다.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/story/${art}.webp`} alt={ALT[art] ?? ""} width={1152} height={864} className="h-auto max-h-[calc(100dvh-6rem)] w-full object-contain" />;
}
