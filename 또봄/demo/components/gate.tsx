"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMe } from "./shell";

// 이웃에게 글을 남기거나 말을 걸기 전에 한 번만 동의와 본인 확인을 받는다. 읽고 듣는 것은 그냥 할 수 있다.
export default function Gate() {
  const { me } = useMe();
  const path = usePathname();
  const waiting = me.idState === "pending";
  if (me.noId) return (
    <div className="card">
      <h2>동의가 한 번 필요해요</h2>
      <p>내 별명과 올리신 글이 이웃에게 보여요. 처음 한 번만 여쭤볼게요.</p>
      <Link href={`/verify?back=${encodeURIComponent(path)}`} className="btn main">살펴보고 동의하기</Link>
    </div>
  );
  return (
    <div className="card">
      <h2>{waiting ? "신분증을 확인하고 있어요" : "본인 확인이 한 번 필요해요"}</h2>
      <p>{waiting ? "운영자가 확인하면 바로 쓰실 수 있어요." : "서로 믿고 이야기하도록 신분증으로 확인해요. 처음 한 번만 하시면 돼요."}</p>
      <Link href={`/verify?back=${encodeURIComponent(path)}`} className={`btn ${waiting ? "line" : "main"}`}>{waiting ? "확인 상태 보기" : "본인 확인하기"}</Link>
    </div>
  );
}
