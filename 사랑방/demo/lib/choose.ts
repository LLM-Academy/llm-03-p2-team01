import { AGES, GUS } from "./options.ts";

// 말씀하신 문장을 선택지와 맞춘다. 가입 때 AI를 쓸 수 없으면 이것으로 고른다. 정해 둔 낱말만 찾으며 짐작하지 않는다. AI를 쓰지 않는다.
export type Choices = { interests: string[]; relation: string; talkTime: string; age: string; gu: string };
type Field = keyof Choices;
type Word = { field: Field; value: string; re: string };

const say = (field: Field, words: Record<string, string>): Word[] => Object.entries(words).map(([value, re]) => ({ field, value, re }));
const WORDS: Word[] = [
  ...say("interests", { "시장 나들이": "시장|장보기|장 보기|장 보는", 산책: "산책|산보|걷기|걷는|걸어 다니", 노래: "노래|트로트|가요", 요리: "요리|음식|반찬", 화초: "화초|화분|꽃|식물", 사진: "사진", "바둑·장기": "바둑|장기", 옛날이야기: "옛날|옛이야기|옛 이야기|추억" }),
  ...say("relation", { 말벗: "말벗|말동무", "취미 친구": "취미", "동네 친구": "동네" }),
  ...say("talkTime", { 오전: "오전|아침", 오후: "오후|점심|낮", 저녁: "저녁|밤" }),
  // 강서구 안의 '서구'처럼 겹치지 않게 앞 글자를 확인한다. 두 글자 이름과 다른 뜻이 있는 이름은 '구'까지 말해야 한다.
  ...GUS.map((g): Word => ({ field: "gu", value: g, re: g.length === 2 || ["수영구", "사상구", "연제구", "북구"].includes(g) ? `(?<![가-힣])${g}` : `(?<![가-힣])${g.slice(0, -1)}(?!대)[구군]?${g === "해운대구" ? "" : "(?!역)"}` })),
];
const NOT = "(?:은|는|이|가|을|를|도|만)?\\s*(?:싫|빼|말고|아니|안 좋|별로|지워|취소)";

const TENS: [string, number][] = [["육십", 60], ["예순", 60], ["칠십", 70], ["일흔", 70], ["팔십", 80], ["여든", 80], ["구십", 90], ["아흔", 90]];
const ONES: [string, number][] = [["일곱", 7], ["여덟", 8], ["아홉", 9], ["하나", 1], ["다섯", 5], ["여섯", 6], ["한", 1], ["두", 2], ["둘", 2], ["세", 3], ["셋", 3], ["네", 4], ["넷", 4], ["일", 1], ["이", 2], ["삼", 3], ["사", 4], ["오", 5], ["육", 6], ["칠", 7], ["팔", 8], ["구", 9]];
export function yearsOf(t: string): number {
  const d = /(?<!\d)(\d{2,3})\s*(?:살|세)/.exec(t);
  const k = new RegExp(`(${TENS.map((x) => x[0]).join("|")})\\s*(${ONES.map((x) => x[0]).join("|")})?\\s*(?:살|세)`).exec(t);
  return d ? Number(d[1]) : k ? TENS.find((x) => x[0] === k[1])![1] + (ONES.find((x) => x[0] === k[2])?.[1] ?? 0) : 0;
}
export function bandOf(n: number): string {
  return n < 65 || n > 120 ? "" : n < 70 ? AGES[0] : n < 75 ? AGES[1] : n < 80 ? AGES[2] : AGES[3];
}

// 말씀에 나온 것만 바꾸고 나머지 선택은 그대로 둔다. "노래는 빼 주세요"처럼 말하면 고른 것을 푼다.
export function choose(said: string, now: Choices): { next: Choices; added: string[]; removed: string[]; full: boolean } {
  const t = said.replace(/[.,!?]/g, " ").replace(/\s+/g, " ");
  const next = { ...now, interests: [...now.interests] };
  const added: string[] = [];
  const removed: string[] = [];
  let full = false;
  const hits = WORDS.flatMap((w) => {
    const m = [...t.matchAll(new RegExp(w.re, "g"))].at(-1);
    return m ? [{ ...w, at: m.index, no: new RegExp(`^${NOT}`).test(t.slice(m.index + m[0].length)) }] : [];
  }).sort((a, b) => a.at - b.at);
  for (const h of [...hits.filter((x) => x.no), ...hits.filter((x) => !x.no)]) {
    if (h.field === "interests") {
      const on = next.interests.includes(h.value);
      if (h.no) {
        if (on) { next.interests = next.interests.filter((x) => x !== h.value); removed.push(h.value); }
      } else if (on) added.push(h.value);
      else if (next.interests.length >= 3) full = true;
      else { next.interests.push(h.value); added.push(h.value); }
    } else if (h.no) {
      if (next[h.field] === h.value) { next[h.field] = ""; removed.push(h.value); }
    } else next[h.field] = h.value;
  }
  for (const f of ["relation", "talkTime", "gu"] as const) if (next[f] && hits.some((h) => h.field === f && !h.no)) added.push(next[f]);
  const age = bandOf(yearsOf(t));
  if (age) { next.age = age; added.push(age); }
  return { next, added, removed, full };
}
