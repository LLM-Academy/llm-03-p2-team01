// 목록에서 긴 이야기를 접는다. 세 문장까지만 보여주고, 접을 것이 없으면 null을 준다.
// 말로 쓴 글에는 마침표가 없을 수 있어, 문장을 나눌 수 없이 길면 낱말 사이에서 자른다.
const SENTENCES = 3, LONG = 150;
export function fold(text: string): string | null {
  const whole = text.trim();
  let n = 0;
  for (const m of whole.matchAll(/[.!?…]+(?=\s)|\n+/g)) {
    const end = m.index + m[0].length;
    if (end > LONG) break;
    if (++n === SENTENCES) return whole.slice(0, end).trim();
  }
  if (whole.length <= LONG) return null;
  const space = whole.lastIndexOf(" ", LONG);
  return `${whole.slice(0, space > 0 ? space : LONG).trim()}…`;
}
