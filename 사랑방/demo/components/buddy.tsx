/* eslint-disable @next/next/no-img-element */
import type { BuddyId } from "@/lib/options";

// 사랑방의 AI 할머니와 AI 할아버지 얼굴. ../할부지.webp에서 한 명씩 잘라 public/buddy에 두었다.
// 이웃 회원과 헷갈리지 않게 쓰는 화면마다 AI라고 적는다.
export default function Buddy({ id, className = "" }: { id: BuddyId; className?: string }) {
  return <img src={`/buddy/${id}.webp`} alt="" width={480} height={480} draggable={false} className={`aspect-square rounded-full border-4 border-white bg-cream object-cover ${className}`} />;
}
