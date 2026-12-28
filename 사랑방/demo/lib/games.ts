import { ApiError, type User } from "./api.ts";
import { one, run, type DB } from "./db.ts";

// 게임방의 내 최고 기록. 회원 본인에게만 보여 주고 다른 회원과 비교하거나 순위를 매기지 않는다.
// 가입하지 않은 손님과 떠난 회원의 기록은 남기지 않는다.
// 점수는 화면이 계산해 보내므로 데모에서는 범위만 검사한다. 실제 서비스에서 순위를 붙이려면 서버가 점수를 다시 확인해야 한다.
const GAMES = ["marble"];
export type Best = { score: number; stage: number; at: number } | null;

const member = (me: User | undefined) => (me && me.status === "active" ? me : undefined);
const check = (game: string) => {
  if (!GAMES.includes(game)) throw new ApiError(404, "없는 게임이에요.");
};

export function best(db: DB, me: User | undefined, game: string): Best {
  check(game);
  const m = member(me);
  if (!m) return null;
  return one<{ score: number; stage: number; at: number }>(db, "SELECT score, stage, at FROM game_best WHERE user_id=? AND game=?", m.id, game) ?? null;
}

// 이번 판이 내 최고 기록보다 높으면 바꾼다. 점수가 같으면 더 높은 단계를 남긴다.
export function record(db: DB, me: User | undefined, game: string, body: Record<string, unknown>) {
  check(game);
  const m = member(me);
  if (!m) throw new ApiError(401, "가입한 분만 기록을 남길 수 있어요.");
  const { score, stage } = body;
  if (!Number.isInteger(score) || !Number.isInteger(stage) || (score as number) < 0 || (score as number) > 10_000_000 || (stage as number) < 1 || (stage as number) > 10_000) {
    throw new ApiError(422, "기록이 올바르지 않아요.");
  }
  const old = best(db, m, game);
  const s = score as number, g = stage as number;
  const better = !old || s > old.score || (s === old.score && g > old.stage);
  if (!better) return { best: old, fresh: false };
  const at = Date.now();
  run(db, "INSERT INTO game_best (user_id, game, score, stage, at) VALUES (?,?,?,?,?) ON CONFLICT(user_id, game) DO UPDATE SET score=excluded.score, stage=excluded.stage, at=excluded.at", m.id, game, s, g, at);
  // 0점은 저장해도 새 기록이라고 축하하지 않는다.
  return { best: { score: s, stage: g, at }, fresh: s > 0 };
}
