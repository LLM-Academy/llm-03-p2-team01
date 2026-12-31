import { createHash, randomBytes } from "node:crypto";
import { all, insert, kstDay, one, run, type DB } from "./db.ts";

// 초대 링크. 링크를 가진 사람이 곧 그 회원이다. 링크 원문은 저장하지 않고 알아볼 수 없게 바꾼 값만 두므로, 잃어버리면 새로 만들어 준다.
export type Invite = { id: number; label: string; role: "member" | "admin"; user_id: number | null; agreed_at: number | null; created_at: number; last_at: number | null; stopped_at: number | null };
const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const fresh = () => randomBytes(24).toString("base64url");

export const inviteOf = (db: DB, token: unknown) => (typeof token === "string" && /^[\w-]{32}$/.test(token) ? one<Invite>(db, "SELECT * FROM invites WHERE hash=? AND stopped_at IS NULL", hash(token)) : undefined);
export function addInvite(db: DB, label: string, role: Invite["role"] = "member") {
  const token = fresh();
  const id = insert(db, "invites", { hash: hash(token), label, role, created_at: Date.now() });
  return { id, token };
}
// 전에 준 링크는 못 쓰게 되고, 회원의 글과 친구는 그대로 이어진다.
export function renewInvite(db: DB, id: number) {
  const token = fresh();
  return run(db, "UPDATE invites SET hash=?, stopped_at=NULL WHERE id=?", hash(token), id).changes ? { id, token } : undefined;
}
export const stopInvite = (db: DB, id: number) => !!run(db, "UPDATE invites SET stopped_at=? WHERE id=? AND stopped_at IS NULL", Date.now(), id).changes;
// 마지막으로 들어온 날. 로그인이 유지되어도 하루에 한 번은 적는다.
export function seen(db: DB, v: Invite, now = Date.now()) {
  if (!v.last_at || kstDay(v.last_at) !== kstDay(now)) run(db, "UPDATE invites SET last_at=? WHERE id=?", now, v.id);
}
export const invites = (db: DB) => all<Invite & { nick: string | null; joined_at: number | null }>(db, "SELECT i.id, i.label, i.role, i.created_at, i.last_at, i.stopped_at, u.nick, u.created_at joined_at FROM invites i LEFT JOIN users u ON u.id=i.user_id AND u.status='active' ORDER BY i.id DESC");
