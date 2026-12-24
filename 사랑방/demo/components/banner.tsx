import Scene from "./scene";

// 홈의 네 칸 탭 아래 배너. 넣을 내용이 아직 정해지지 않아 예시 문구를 쓴다. 정해지면 이 값만 바꾼다.
const BANNER = { badge: "예시 배너", title: "올겨울, 이웃과 따뜻한 이야기를 나눠요", note: "여기에 넣을 내용은 준비하고 있어요." };

export default function Banner() {
  return (
    <section aria-label="배너" className="bg-gold text-ink">
      <div className="flex flex-col items-start gap-2 px-5 pt-4 pb-4">
        <p className="rounded-full bg-white px-3 py-0.5 text-[.95rem] font-bold text-umber">{BANNER.badge}</p>
        <h1 className="text-[1.3rem]! text-balance">{BANNER.title}</h1>
        <p>{BANNER.note}</p>
      </div>
      <Scene />
    </section>
  );
}
