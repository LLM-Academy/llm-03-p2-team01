import { ApiError, getUser, handle, type User } from "./api.ts";
import { one, type DB } from "./db.ts";

// 취미 이야기방에서 이름을 누르면 나오는 화면. 그 사람이 이 방에 올린 글을 모아 보고 친구 요청을 한다.
type Author = { id: number };
export function person<P extends { author: Author; tie: { state: string } }>(db: DB, me: User | undefined, id: number) {
  if (!me) throw new ApiError(401, "먼저 회원을 골라 주세요.");
  const u = getUser(db, id);
  const blocked = one(db, "SELECT 1 FROM blocks WHERE (blocker=? AND blocked=?) OR (blocker=? AND blocked=?)", me.id, id, id, me.id);
  if (!u || u.role !== "member" || u.cohort !== me.cohort || blocked) throw new ApiError(404, "지금은 볼 수 없는 회원이에요.");
  const mine = u.id === me.id;
  // 볼 수 있는 글과 친구 관계의 규칙은 취미 이야기방과 같은 것을 쓴다. 고민은 한곳에 모아 보이지 않게 넣지 않는다.
  const posts = (handle(db, me, "GET", ["memory"]) as { posts: P[] }).posts.filter((p) => p.author.id === id);
  return {
    id, nick: u.nick, mine, posts, tie: posts[0]?.tie ?? ({ state: "off" } as P["tie"]),
    // 나이대와 사는 곳은 공개한 것만, 관심사는 이웃 소개를 켠 회원의 것만 남에게 보여준다.
    about: [u.show_age ? u.age : null, u.show_gu ? u.gu : null, ...(mine || u.recommend ? (JSON.parse(u.interests) as string[]) : [])].filter((x): x is string => !!x),
  };
}
