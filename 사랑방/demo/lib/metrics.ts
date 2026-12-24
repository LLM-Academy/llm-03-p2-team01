import { all, DAY, kstDay, one, type DB } from "./db.ts";

type Talk = { from_id: number; to_id: number; at: number };
type Pair = { a: number; b: number; known: string };

// 4주 반복 교류율: 가입 후 28일 안에 새 상대와 서로 다른 2일 이상 양방향으로 대화한 사람 ÷ 관찰 기간이 지난 가입자
export function metrics(db: DB, now = Date.now()) {
  const members = all<{ id: number; created_at: number }>(db, "SELECT id, created_at FROM users WHERE role='member'");
  const ids = new Set(members.map((m) => m.id));
  const talks = all<Talk>(db, "SELECT user_id from_id, to_id, created_at at FROM replies UNION ALL SELECT user_id, to_id, created_at FROM messages")
    .filter((t) => ids.has(t.from_id) && ids.has(t.to_id));
  const known = new Map(all<Pair>(db, "SELECT a, b, known FROM connections").map((c) => [`${c.a}-${c.b}`, c.known]));

  const observed = members.filter((m) => now - m.created_at >= 28 * DAY);
  let repeat = 0;
  let unknown = 0;
  for (const m of observed) {
    const days = new Map<number, Map<string, number>>();
    for (const t of talks) {
      if (t.from_id !== m.id && t.to_id !== m.id) continue;
      if (t.at < m.created_at || t.at >= m.created_at + 28 * DAY) continue;
      const other = t.from_id === m.id ? t.to_id : t.from_id;
      const byDay = days.get(other) ?? new Map<string, number>();
      byDay.set(kstDay(t.at), (byDay.get(kstDay(t.at)) ?? 0) | (t.from_id === m.id ? 1 : 2));
      days.set(other, byDay);
    }
    const partners = [...days].filter(([, d]) => [...d.values()].filter((v) => v === 3).length >= 2);
    const kinds = partners.map(([o]) => known.get(`${Math.min(o, m.id)}-${Math.max(o, m.id)}`) ?? "unknown");
    if (kinds.includes("new")) repeat++;
    else if (kinds.includes("unknown")) unknown++;
  }

  const firsts = members
    .map((m) => one<{ id: number; user_id: number; created_at: number }>(db, "SELECT id, user_id, created_at FROM posts WHERE user_id=? ORDER BY created_at LIMIT 1", m.id))
    .filter((p) => p !== undefined && now - p.created_at >= 2 * DAY);
  const answered = firsts.filter((p) =>
    p && one(db, "SELECT 1 FROM replies r JOIN users u ON u.id=r.user_id WHERE r.post_id=? AND u.role='member' AND r.user_id<>? AND r.created_at<?", p.id, p.user_id, p.created_at + 2 * DAY));

  return {
    members: members.length,
    repeat: { num: repeat, den: observed.length, unknown },
    firstReply: { num: answered.length, den: firsts.length },
  };
}
