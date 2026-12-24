"use client";
import BuddyPick from "@/components/buddy-pick";
import { BUDDY_IDS, KINDS } from "@/lib/options";

// 먼저 할머니와 할아버지 중에서 고른다. 다음 화면에서 인물을 고른다.
export default function BuddyKinds() {
  return <BuddyPick title="누구와 이야기할까요?" items={KINDS.map((k) => ({ href: `/buddy/${k.id}`, face: BUDDY_IDS[k.id][0], name: k.name }))} />;
}
