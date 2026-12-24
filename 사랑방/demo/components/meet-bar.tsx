import Link from "next/link";
import Portrait from "./portrait";

const FACES = [{ id: 2, nick: "정호", admin: false }, { id: 5, nick: "순자", admin: false }];

// 홈의 한 줄 배너 버튼. 이웃을 한 사람씩 넘겨 보는 화면으로 간다.
export default function MeetBar() {
  return (
    <Link href="/meet" className="flex min-h-20 items-center gap-3 rounded-3xl bg-bark px-4 py-3 text-white active:bg-umber">
      <span className="flex shrink-0" aria-hidden="true">{FACES.map((f, i) => <span key={f.id} className={`size-[52px] overflow-hidden rounded-full border-3 border-white ${i ? "-ml-4" : ""}`}><Portrait who={f} photo={null} /></span>)}</span>
      <span className="min-w-0 grow leading-snug"><span className="block text-[1.1rem] font-extrabold">새 이웃 만나기</span><span className="block text-[.95rem]">사진 보며 친구 찾기</span></span>
      <svg width="16" height="28" viewBox="0 0 16 28" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0"><path d="m3 4 10 10L3 24" /></svg>
    </Link>
  );
}
