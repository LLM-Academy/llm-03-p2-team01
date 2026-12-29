import { handle, type User } from "./api.ts";
import { one, type DB } from "./db.ts";

// 취미 이야기방 목록. 글마다 가장 최근 답장을 하나 붙여, 글을 열지 않아도 목록에서 바로 보이게 한다.
export type Last = { nick: string; text: string | null; mine: boolean } | null;
export function room<P extends { id: number }>(db: DB, me: User | undefined) {
  const data = handle(db, me, "GET", ["memory"]) as { posts: P[] };
  return { ...data, posts: data.posts.map((p) => ({ ...p, last: last(db, me!, p.id) })) };
}

// 지우거나 숨긴 답장, 떠났거나 차단한 이웃의 답장은 보이지 않는다.
function last(db: DB, me: User, post: number): Last {
  const r = one<{ nick: string; text: string | null; user_id: number }>(db, `SELECT u.nick, r.text, r.user_id FROM replies r JOIN users u ON u.id=r.user_id
    WHERE r.post_id=? AND r.deleted_at IS NULL AND r.hidden=0 AND u.status='active' AND u.cohort=?
      AND NOT EXISTS (SELECT 1 FROM blocks WHERE (blocker=? AND blocked=u.id) OR (blocker=u.id AND blocked=?))
    ORDER BY r.created_at DESC, r.id DESC LIMIT 1`, post, me.cohort, me.id, me.id);
  return r ? { nick: r.nick, text: r.text, mine: r.user_id === me.id } : null;
}
