import { all, DAY, insert, kstDay, one, run, type DB } from "./db.ts";

// 안부 알림: 하루 걸음 수가 기준 이하이면 본인에게 먼저 묻고, 답이 없을 때만 자녀에게 알린다.
export const STEP_LIMIT = 10;
export const ASK_HOUR = 20;
export const WAIT_MS = 2 * 3_600_000;

export type Care = { user_id: number; on_: number; name: string; phone: string };
type Alert = { id: number; user_id: number; day: string; steps: number; status: "asked" | "ok" | "sent"; asked_at: number; sent_at: number | null; message: string | null };

export const kstTime = (day: string, hour: number) => Date.parse(`${day}T00:00:00Z`) + (hour - 9) * 3_600_000;
const alertOf = (db: DB, uid: number, day: string) => one<Alert>(db, "SELECT * FROM care_alerts WHERE user_id=? AND day=?", uid, day);

export function saveSteps(db: DB, uid: number, day: string, count: number) {
  run(db, "INSERT INTO steps (user_id, day, count) VALUES (?,?,?) ON CONFLICT (user_id, day) DO UPDATE SET count=excluded.count", uid, day, count);
}

const stepsOn = (db: DB, uid: number, day: string) => one<{ count: number }>(db, "SELECT count FROM steps WHERE user_id=? AND day=?", uid, day)?.count ?? null;
// 기록이 없으면 0걸음이 아니라 null로 구분한다.
export const mySteps = (db: DB, uid: number, now = Date.now()) => ({ today: stepsOn(db, uid, kstDay(now)), yesterday: stepsOn(db, uid, kstDay(now - DAY)) });

export function checkCare(db: DB, uid: number, now: number) {
  const care = one<Care>(db, "SELECT * FROM care WHERE user_id=? AND on_=1", uid);
  if (!care) return;
  const day = kstDay(now);
  // 자정을 넘겨 확인해도 답을 기다리던 알림을 놓치지 않는다.
  for (const a of all<Alert>(db, "SELECT * FROM care_alerts WHERE user_id=? AND status='asked' AND day>=?", uid, kstDay(now - DAY))) {
    if (now - a.asked_at < WAIT_MS) continue;
    const nick = one<{ nick: string }>(db, "SELECT nick FROM users WHERE id=?", uid)!.nick;
    const message = `[사랑방] 오늘 ${nick}님의 휴대전화에 걸음이 ${a.steps}보만 기록됐어요. 저녁에 안부를 여쭸지만 아직 답이 없습니다. 휴대전화를 두고 다니셨을 수도 있으니 전화 한 통 드려 보세요.`;
    run(db, "UPDATE care_alerts SET status='sent', sent_at=?, message=? WHERE id=?", now, message, a.id);
  }
  if (now < kstTime(day, ASK_HOUR) || alertOf(db, uid, day)) return;
  // 기록이 아예 없으면 움직이지 않은 것인지 연결이 끊긴 것인지 알 수 없으므로 알리지 않는다.
  const steps = stepsOn(db, uid, day);
  if (steps !== null && steps <= STEP_LIMIT) insert(db, "care_alerts", { user_id: uid, day, steps, status: "asked", asked_at: now });
}

export function careView(db: DB, uid: number, now = Date.now()) {
  const c = one<Care>(db, "SELECT * FROM care WHERE user_id=?", uid);
  const day = kstDay(now);
  const a = alertOf(db, uid, day);
  return {
    on: !!c?.on_, name: c?.name ?? "", phone: c?.phone ?? "",
    steps: stepsOn(db, uid, day),
    alert: a ? { status: a.status, steps: a.steps, message: a.message } : null,
  };
}
