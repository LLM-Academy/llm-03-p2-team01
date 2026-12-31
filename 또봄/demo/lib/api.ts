import { randomInt } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { type Draft, keepable, themesIn } from "./book.ts";
import { bookTo, careView, checkBook, checkCare, kstTime, mySteps, saveSteps, setWeekly, weeklyView } from "./care.ts";
import { CHECKED, DAILY, TOPICS, pickDay, welfareNow } from "./daily.ts";
import { all, DAY, DEMO_USERS, insert, kstDay, MEDIA_DIR, one, run, SAMPLE_RANKS, type DB } from "./db.ts";
import { nextDelivery } from "./letters.ts";
import { metrics } from "./metrics.ts";
import { addInvite, invites, renewInvite, stopInvite, type Invite } from "./invites.ts";
import { real, work } from "./real.ts";
import { band, blur, isSpot, KMS, kmBetween, START_KM } from "./near.ts";
import { ANY, CHEERS, GUEST_LIMIT, REPORT_REASONS, ROOMS, THEMES, type Line } from "./options.ts";
import { isRegion } from "./region.ts";
import { isFriend, isTag, type Kind } from "./sort.ts";
import { isJob, welfareFor } from "./welfare.ts";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
const fail = (status: number, message: string): never => {
  throw new ApiError(status, message);
};

export type User = {
  id: number; cohort: string; role: string; status: string; nick: string; interests: string; relation: string | null;
  gu: string | null; show_gu: number; recommend: number; photo_id: number | null; speech_at: number | null; tidy_at: number | null; tidy_chat_at: number | null; comment_at: number | null; talk_at: number | null; store_at: number | null; consent_at: number | null; id_state: "pending" | "verified" | "retry" | null; id_photo: number | null; lat: number | null; lng: number | null; near_km: number | null; created_at: number;
};
type Content = { id: number; user_id: number; text: string | null; media_id: number | null; hidden: number; deleted_at: number | null; created_at: number };
type Post = Content & { prompt_id: number | null; room: string | null; photo_id: number | null; art: string | null };
type Conn = { id: number; a: number; b: number; requester: number; status: string; greeting: string; known: string; updated_at: number };
type Letter = Content & { connection_id: number; to_id: number; read_at: number | null; req_key: string | null };
type Media = { id: number; user_id: number; file: string; mime: string; ms: number; purpose: string; used: number };
type Body = Record<string, unknown>;

const log = (db: DB, u: number, name: string, target: number | null) => insert(db, "events", { user_id: u, name, target, created_at: Date.now() });
const tags = (u: User) => JSON.parse(u.interests) as string[];
// 만나고 싶은 친구. 하나만 고르던 때의 값은 이름 그대로 저장되어 있다.
const wants = (u: User): string[] => (!u.relation ? [] : u.relation.startsWith("[") ? (JSON.parse(u.relation) as string[]) : [u.relation]);

export const getUser = (db: DB, id: number) => one<User>(db, "SELECT * FROM users WHERE id=? AND status='active'", id);
const blocked = (db: DB, x: number, y: number) => !!one(db, "SELECT 1 FROM blocks WHERE (blocker=? AND blocked=?) OR (blocker=? AND blocked=?)", x, y, y, x);

// 같은 실증 그룹의 이용 중인 회원이며 서로 차단하지 않았을 때만 상대로 인정한다.
function peer(db: DB, me: User, id: number): User {
  const u = getUser(db, id);
  if (!u || u.cohort !== me.cohort || blocked(db, me.id, id)) return fail(404, "지금은 만날 수 없는 이웃이에요.");
  return u;
}
// 화면에 나오는 회원의 이름표. 보는 사람(me)을 주면 그 사람이 볼 수 있는 프로필 사진도 담는다.
const card = (db: DB, id: number, me?: User) => {
  const u = one<User>(db, "SELECT * FROM users WHERE id=?", id);
  if (!u || u.status !== "active") return { id: 0, nick: "떠난 이웃", admin: false, photo: null };
  return { id: u.id, nick: u.nick, admin: u.role === "admin", photo: !me ? null : u.id === me.id ? u.photo_id : photoFor(me, u) };
};
const voice = (db: DB, id: number | null) => (id ? one<{ id: number; ms: number }>(db, "SELECT id, ms FROM media WHERE id=?", id) ?? null : null);

function str(v: unknown, max: number): string {
  if (v !== undefined && v !== null && typeof v !== "string") fail(422, "입력한 내용을 다시 확인해 주세요.");
  const s = ((v as string) ?? "").trim();
  if (s.length > max) fail(422, `${max}자까지 쓸 수 있어요. 조금만 줄여 주세요.`);
  return s;
}
const reqKey = (b: Body) => str(b.key, 80) || fail(422, "화면을 새로 고친 뒤 다시 시도해 주세요.");

// 글이나 본인이 올린 음성 중 하나는 꼭 있어야 한다. 한 번 쓴 음성은 다시 붙일 수 없다.
function content(db: DB, me: User, b: Body) {
  const text = str(b.text, 500);
  let media_id: number | null = null;
  if (b.mediaId !== undefined && b.mediaId !== null) {
    const m = one<Media>(db, "SELECT * FROM media WHERE id=?", Number(b.mediaId) || 0);
    if (!m || m.user_id !== me.id) return fail(403, "본인이 녹음한 목소리만 올릴 수 있어요.");
    if (m.purpose !== "talk" || m.used) return fail(422, "이 녹음은 쓸 수 없어요. 다시 녹음해 주세요.");
    run(db, "UPDATE media SET used=1 WHERE id=?", m.id);
    media_id = m.id;
  }
  if (!text && !media_id) fail(422, "목소리를 녹음하거나 글을 써 주세요.");
  return { text: text || null, media_id };
}

export function dropMedia(db: DB, id: number | null) {
  const m = id ? one<Media>(db, "SELECT * FROM media WHERE id=?", id) : undefined;
  if (!m) return;
  for (const t of ["posts", "replies", "messages"]) run(db, `UPDATE ${t} SET media_id=NULL WHERE media_id=?`, m.id);
  for (const t of ["users", "posts"]) run(db, `UPDATE ${t} SET photo_id=NULL WHERE photo_id=?`, m.id);
  run(db, "UPDATE users SET id_photo=NULL WHERE id_photo=?", m.id);
  run(db, "DELETE FROM media WHERE id=?", m.id);
  const now = work.getStore();
  if (now) now.drops.push(m.file); // 저장이 끝난 뒤에 지운다
  else fs.rmSync(path.join(MEDIA_DIR, m.file), { force: true });
}
function erase(db: DB, table: "posts" | "replies" | "messages", row: Content) {
  dropMedia(db, row.media_id);
  if (table === "posts") {
    dropMedia(db, (row as Post).photo_id);
    run(db, "DELETE FROM cheers WHERE post_id=?", row.id);
  }
  run(db, `UPDATE ${table} SET text=NULL, deleted_at=? WHERE id=?`, Date.now(), row.id);
}

const visible = (db: DB, me: User, c: Content | undefined): boolean => {
  if (!c || c.deleted_at || c.hidden) return false;
  const u = one<User>(db, "SELECT * FROM users WHERE id=?", c.user_id);
  return !!u && u.status === "active" && u.cohort === me.cohort && !blocked(db, me.id, u.id);
};
const getPost = (db: DB, me: User, id: number): Post => {
  const p = one<Post>(db, "SELECT * FROM posts WHERE id=?", id);
  return p && visible(db, me, p) ? p : fail(404, "지워졌거나 볼 수 없는 이야기예요.");
};
// 그때 그 부산에 답한 이야기도 옛날 사진 쪽에 함께 모은다.
const roomOf = (db: DB, p: Post) => p.room ?? (one(db, "SELECT 1 FROM prompts WHERE id=? AND kind='memory'", p.prompt_id) ? "old" : null);
// 글에 받은 마음. 떠났거나 나와 차단한 이웃의 것은 세지 않는다.
function cheersOf(db: DB, me: User, id: number) {
  const list = all<{ user_id: number; kind: string }>(db, "SELECT c.user_id, c.kind FROM cheers c JOIN users u ON u.id=c.user_id WHERE c.post_id=? AND u.status='active'", id).filter((c) => !blocked(db, me.id, c.user_id));
  const cheers: Record<string, number> = {};
  for (const c of list) cheers[c.kind] = (cheers[c.kind] ?? 0) + 1;
  return { cheers, cheer: list.find((c) => c.user_id === me.id)?.kind ?? null };
}
const viewPost = (db: DB, me: User, p: Post) => ({
  id: p.id, author: card(db, p.user_id, me), tie: tie(db, me, p.user_id), text: p.text, voice: voice(db, p.media_id), at: p.created_at,
  prompt: one<{ topic: string }>(db, "SELECT topic FROM prompts WHERE id=?", p.prompt_id)?.topic,
  room: roomOf(db, p), photo: p.photo_id, art: p.art,
  replies: all<Content>(db, "SELECT * FROM replies WHERE post_id=? AND deleted_at IS NULL AND hidden=0", p.id).length,
  ...cheersOf(db, me, p.id),
});

const conn = (db: DB, x: number, y: number) => one<Conn>(db, "SELECT * FROM connections WHERE a=? AND b=?", Math.min(x, y), Math.max(x, y));
const other = (c: Conn, me: number) => (c.a === me ? c.b : c.a);
// 글쓴이와 나의 관계. 거절된 요청은 신청한 사람에게 '보냄'으로만 보인다.
function tie(db: DB, me: User, id: number): { state: "none" | "sent" | "received" | "friend" | "off"; box?: number } {
  const u = getUser(db, id);
  if (!u || u.id === me.id || u.role !== "member" || me.role !== "member") return { state: "off" };
  const c = conn(db, me.id, id);
  if (!c) return { state: "none" };
  if (c.status === "accepted") return { state: "friend", box: c.id };
  if (c.status === "pending") return { state: c.requester === me.id ? "sent" : "received" };
  if (Date.now() - c.updated_at >= 30 * DAY) return { state: "none" };
  return { state: c.status === "rejected" && c.requester === me.id ? "sent" : "off" };
}
// 답장은 한 번만: 한 통을 보내면 친구의 새 편지가 도착해야 또 보낼 수 있다. 날이 바뀌어도 풀리지 않는다.
// 친구의 편지는 도착한 때를 기준으로 본다. 내가 쓰기 전에 보낸 편지라도 그 뒤에 도착했으면 답장할 수 있다. 도착하기 전에 지운 편지는 온 것이 아니다.
// 친구 요청의 첫 인사(req_key 없음)와 보낸 뒤 지운 편지는 세지 않는다. 지우면 바로 다시 쓸 수 있다.
function waiting(db: DB, me: User, id: number): boolean {
  const now = Date.now();
  const list = all<Letter>(db, "SELECT * FROM messages WHERE connection_id=? ORDER BY id", id);
  const mine = list.filter((m) => m.user_id === me.id && m.req_key && !m.deleted_at).at(-1);
  if (!mine) return false;
  return !list.some((m) => m.to_id === me.id && arrival(m) <= now && !(m.deleted_at && m.deleted_at < arrival(m)) && (m.id > mine.id || arrival(m) > mine.created_at));
}
// 대화의 마지막 편지만, 상대가 읽기 전까지 지울 수 있다. 상대가 답장했거나 내가 새 편지를 보냈으면 그 앞의 편지는 지울 수 없다. 지운 편지도 세므로 마지막 편지를 지워도 앞의 편지가 풀리지 않는다.
// 편지가 받는 사람에게 도착하는 때. 친구 요청의 첫 인사와 시연용 예시 편지는 바로 도착한다. 이미 읽은 편지는 늦어도 읽은 때 도착한 것이다.
// LETTER_NOW=1이면 모두 바로, LETTER_DELAY=15면 보낸 지 15초 뒤에 도착한다. 자동 검사, 테스트, 시연에서만 쓴다.
const arrival = (m: Letter) => (!m.req_key || m.req_key.startsWith("seed-") || process.env.LETTER_NOW === "1" ? m.created_at : Math.min(Number(process.env.LETTER_DELAY) > 0 ? m.created_at + Number(process.env.LETTER_DELAY) * 1000 : nextDelivery(m.created_at), m.read_at ?? Infinity));
// 나에게 보이는 편지와 그 시각(when). 내가 쓴 편지는 쓴 때, 받은 편지는 도착한 때이며 그 순서로 놓는다. 도착하지 않은 편지는 담지 않고, 오고 있다는 것만 대화창에 coming으로 알린다.
// 대화방을 나간 회원에게는 나갈 때까지의 편지를 보이지 않는다. 나간 뒤에 도착한 편지는 보인다. 상대의 편지함은 그대로다.
// 지운 편지도 담으므로 보여줄 때는 shown으로 거른다.
function lettersOf(db: DB, me: User, id: number): (Letter & { when: number })[] {
  const left = one<{ target: number; at: number }>(db, "SELECT e.target, e.created_at at FROM events e JOIN messages m ON m.id=e.target WHERE e.user_id=? AND e.name='leave' AND m.connection_id=? ORDER BY e.id DESC LIMIT 1", me.id, id);
  return all<Letter>(db, "SELECT * FROM messages WHERE connection_id=?", id)
    .map((m) => ({ ...m, when: m.user_id === me.id ? m.created_at : arrival(m) }))
    .filter((m) => m.when <= Date.now() && (!left || m.id > left.target || m.when > left.at))
    .sort((x, y) => x.when - y.when || x.id - y.id);
}
const shown = (m: Letter) => !m.deleted_at && !m.hidden;
function friendship(db: DB, me: User, id: number): { c: Conn; to: User } {
  const c = one<Conn>(db, "SELECT * FROM connections WHERE id=?", id);
  if (!c || (c.a !== me.id && c.b !== me.id)) return fail(404, "편지함을 찾지 못했어요.");
  if (c.status !== "accepted" || blocked(db, c.a, c.b)) return fail(403, "서로 친구가 된 뒤에 편지를 보낼 수 있어요.");
  return { c, to: peer(db, me, other(c, me.id)) };
}

// 추천 점수: 공통 관심사 하나에 20점(최대 40), 공개한 같은 구·군 20, 만나고 싶은 친구가 하나라도 같으면 10(여러 개여도 10)
export function score(me: User, u: User) {
  const common = tags(me).filter((t) => t !== ANY.likes && tags(u).includes(t));
  const sameGu = !!me.show_gu && !!u.show_gu && !!me.gu && me.gu === u.gu;
  const sameWants = wants(me).filter((r) => r !== ANY.friend && wants(u).includes(r));
  const points = Math.min(common.length * 20, 40) + (sameGu ? 20 : 0) + (sameWants.length ? 10 : 0);
  // 양쪽이 소개에 써도 된다고 한 사실만 담는다.
  const same = [...common, ...(sameGu ? [u.gu!] : []), ...sameWants];
  return { points, same };
}
function candidates(db: DB, me: User) {
  const now = Date.now();
  return all<User>(db, "SELECT * FROM users WHERE cohort=? AND role='member' AND status='active' AND recommend=1 AND id_state='verified' AND id<>?", me.cohort, me.id).filter((u) => {
    if (blocked(db, me.id, u.id) || one(db, "SELECT 1 FROM picks WHERE user_id=? AND target=? AND state='hidden'", me.id, u.id)) return false;
    const c = conn(db, me.id, u.id);
    if (!c) return true;
    return c.status !== "accepted" && c.status !== "pending" && now - c.updated_at >= 30 * DAY;
  });
}
// 두 사람 모두 위치를 켰을 때만 거리를 안다.
const kmTo = (me: User, u: User) => (me.lat === null || me.lng === null || u.lat === null || u.lng === null ? null : kmBetween({ lat: me.lat, lng: me.lng }, { lat: u.lat, lng: u.lng }));
// 위치를 켠 회원에게는 3km(넓혔으면 넓힌 거리) 안의 이웃만 소개한다. 위치를 끄거나 '거리 상관없이'(0)로 넓히면 거리로 거르지 않는다.
const reach = (me: User) => (me.lat === null ? null : (me.near_km ?? START_KM));
const within = (me: User, u: User) => { const max = reach(me); if (!max) return true; const km = kmTo(me, u); return km !== null && km <= max; };
export function recommend(db: DB, me: User) {
  if (me.role !== "member" || !me.recommend || !verified(me)) return [];
  const day = kstDay(Date.now());
  const all_ = candidates(db, me);
  const pool = all_.filter((u) => within(me, u)).map((u) => ({ u, ...score(me, u) })).filter((x) => x.points > 0).sort((x, y) => y.points - x.points || x.u.id - y.u.id);
  const seen = all<{ target: number; state: string }>(db, "SELECT target, state FROM picks WHERE user_id=? AND day=? ORDER BY rowid", me.id, day);
  const fresh = pool.filter((x) => !seen.some((s) => s.target === x.u.id));
  const add = (x: (typeof pool)[number] | undefined) => {
    if (!x) return;
    fresh.splice(fresh.indexOf(x), 1);
    seen.push({ target: x.u.id, state: "shown" });
    run(db, "INSERT INTO picks (user_id, target, day) VALUES (?,?,?)", me.id, x.u.id, day);
  };
  // 거리를 바꿔 이제 보이지 않는 이웃은 오늘 소개한 세 명에서 뺀다.
  const far = new Set(all_.filter((u) => !within(me, u)).map((u) => u.id));
  while (seen.filter((s) => !far.has(s.target)).length < 3 && fresh.length) add(fresh[0]);
  return seen.filter((s) => s.state !== "hidden").flatMap((s) => {
    const x = pool.find((p) => p.u.id === s.target);
    return x ? [{ ...card(db, x.u.id), same: x.same }] : [];
  }).slice(0, 3);
}

// 사진은 이웃 소개를 켠 사람끼리만 서로 볼 수 있다.
export const photoFor = (me: User, u: User) => (u.photo_id && u.recommend && me.recommend && verified(u) && verified(me) ? u.photo_id : null);
export function setPhoto(db: DB, me: User, file: string) {
  member(me);
  const old = me.photo_id;
  const id = insert(db, "media", { user_id: me.id, file, mime: "image/jpeg", ms: 0, purpose: "photo", used: 1, created_at: Date.now() });
  run(db, "UPDATE users SET photo_id=? WHERE id=?", id, me.id);
  dropMedia(db, old);
  return { id };
}

// 신분증 사진. 뒷자리는 휴대전화에서 지운 뒤에 온다. 서버는 지우기 전 사진을 받지 않으므로 다시 확인하지 못한다. 운영자가 눈으로 본다.
export function addId(db: DB, me: User, file: string) {
  member(me);
  if (real()) fail(403, "신분증 사진은 받지 않아요.");
  if (!me.consent_at) fail(403, "신분증 사진을 보관하는 데 먼저 동의해 주세요.");
  if (verified(me)) fail(409, "이미 본인 확인을 마치셨어요.");
  dropMedia(db, me.id_photo);
  const id = insert(db, "media", { user_id: me.id, file, mime: "image/jpeg", ms: 0, purpose: "id", used: 1, created_at: Date.now() });
  run(db, "UPDATE users SET id_state='pending', id_photo=? WHERE id=?", id, me.id);
  return { id };
}

// 취미 이야기방에 올릴 사진. 글과 함께 올리기 전까지는 본인만 볼 수 있다.
export function addSnap(db: DB, me: User, file: string) {
  member(me);
  outward(me);
  const today = all<{ created_at: number }>(db, "SELECT created_at FROM media WHERE user_id=? AND purpose='snap'", me.id).filter((m) => kstDay(m.created_at) === kstDay(Date.now()));
  if (today.length >= 20) fail(409, "사진은 하루에 스무 장까지 올릴 수 있어요. 내일 다시 올려 주세요.");
  return { id: insert(db, "media", { user_id: me.id, file, mime: "image/jpeg", ms: 0, purpose: "snap", created_at: Date.now() }) };
}

function profile(b: Body) {
  const nick = str(b.nick, 10) || fail(422, "불러 드릴 별명을 적어 주세요.");
  const interests = Array.isArray(b.interests) ? [...new Set(b.interests)].filter(isTag) : [];
  if (interests.length < 1 || interests.length > 3) fail(422, "관심사를 한 개에서 세 개까지 골라 주세요.");
  const friends = [...new Set(Array.isArray(b.relation) ? b.relation : [b.relation])].filter(isFriend).slice(0, 9);
  return {
    nick, interests: JSON.stringify(interests), relation: friends.length ? JSON.stringify(friends) : null,
    gu: isRegion(b.gu) ? b.gu : null, show_gu: b.showGu ? 1 : 0, recommend: b.recommend ? 1 : 0,
  };
}
const view = (u: User) => ({
  id: u.id, nick: u.nick, admin: u.role === "admin", interests: tags(u), relation: wants(u), gu: u.gu, showGu: !!u.show_gu, recommend: !!u.recommend, photo: u.photo_id, speech: agreedTo(u.speech_at), tidyLetter: agreedTo(u.tidy_chat_at), talk: agreedTo(u.talk_at), store: !!u.store_at, agreed: !!u.consent_at, verified: verified(u), idOff: skipId(), noId: real(), idState: u.id_state, near: reach(u),
});

// 같은 별명이 있으면 뒤에 번호를 붙여 구분한다(박금자, 박금자2, 박금자3). 번호까지 열 글자를 넘지 않게 한다. taken은 다른 곳에 쌓인 별명이다(lib/members.ts).
export function freeNick(db: DB, base: string, taken = (nick: string) => !nick) {
  let nick = base;
  for (let n = 2; taken(nick) || one(db, "SELECT 1 FROM users WHERE nick=? AND status='active'", nick); n++) nick = `${base.slice(0, 10 - String(n).length)}${n}`;
  return nick;
}
export function join(db: DB, b: Body) {
  if (b.over65 !== true) fail(422, "또봄은 만 65세 이상 어르신을 위한 곳이에요.");
  const p = profile(b);
  p.nick = freeNick(db, p.nick);
  // 본인 확인을 건너뛰는 데모에서는 이웃 소개를 켠 채 시작한다. 확인할 때는 그 화면에서 고른다.
  // 번호를 차례로 매기면 서버가 처음 자료로 돌아갔을 때 다른 분의 계정으로 이어질 수 있다.
  return insert(db, "users", { id: randomInt(1000, 2 ** 47), cohort: real() ? "pilot" : "demo", ...p, ...(skipId() ? { recommend: 1 } : {}), store_at: b.store === true ? Date.now() : null, created_at: Date.now() });
}

// 초대받은 분이 회원이 된다. 링크 하나로 한 분만 가입하고, 떠나신 뒤에는 같은 링크로 다시 가입하실 수 있다.
export function joinInvited(db: DB, v: Invite, b: Body) {
  if (v.role !== "member" || (v.user_id && getUser(db, v.user_id))) fail(409, "이미 들어오셨어요. 화면을 새로 열어 주세요.");
  if (!v.agreed_at) fail(403, "먼저 정보를 보관하는 데 동의해 주세요.");
  const id = join(db, b);
  run(db, "UPDATE invites SET user_id=? WHERE id=?", id, v.id);
  return id;
}
// 운영자는 가입 절차 없이 처음 들어올 때 계정을 만든다.
export function invitedUser(db: DB, v: Invite) {
  if (v.user_id || v.role !== "admin") return v.user_id ? getUser(db, v.user_id) : undefined;
  const id = insert(db, "users", { id: randomInt(1000, 2 ** 47), cohort: "pilot", role: "admin", nick: "또봄 운영자", created_at: Date.now() });
  run(db, "UPDATE invites SET user_id=? WHERE id=?", id, v.id);
  return getUser(db, id);
}

// 시연용 배포는 서버가 여러 대로 나뉘고 저장한 것을 서로 나누지 않는다. 가입한 분이 사라지지 않게 회원 정보를 본인 브라우저의 쿠키에도 담아 두었다가 되살린다.
// 글과 대화는 되살리지 못한다. 실제 서비스에서는 외부 데이터베이스를 쓰고 이것을 뺀다.
const FLAGS = { speech: "speech_at", tidyLetter: "tidy_chat_at", talk: "talk_at", store: "store_at" } as const;
// 편지 글 정리의 AI 회사. 다른 회사일 때 담은 쿠키의 동의는 되살리지 않는다.
const AI_COMPANY = "google";
export const snapshot = (u: User) => {
  const v = view(u);
  return { id: v.id, nick: v.nick, interests: v.interests, relation: v.relation, gu: v.gu, showGu: v.showGu, recommend: v.recommend, speech: !!u.speech_at, tidyLetter: !!u.tidy_chat_at, talk: !!u.talk_at, store: !!u.store_at, ai: AI_COMPANY, ...(u.lat === null ? {} : { spot: [u.lat, u.lng, u.near_km] }) };
};
export function restore(db: DB, id: number, b: Body): User | undefined {
  // 예시 회원과 운영자(1~9번)는 쿠키로 만들거나 바꿀 수 없다.
  if (!Number.isSafeInteger(id) || id < 1000 || b.id !== id) return getUser(db, id);
  const old = one<User>(db, "SELECT * FROM users WHERE id=?", id);
  if (old && (old.status !== "active" || JSON.stringify(snapshot(old)) === JSON.stringify(b))) return getUser(db, id);
  const row: Record<string, string | number | null> = { ...profile(b) };
  const stale = b.ai !== AI_COMPANY ? ["tidyLetter"] : [];
  for (const [k, col] of Object.entries(FLAGS)) row[col] = b[k] === true && !stale.includes(k) ? (old?.[col] ?? Date.now()) : null;
  const [lat, lng, km] = Array.isArray(b.spot) ? (b.spot as unknown[]) : [];
  const spot = isSpot(lat, lng) ? blur({ lat: lat as number, lng: lng as number }) : null;
  Object.assign(row, { lat: spot?.lat ?? null, lng: spot?.lng ?? null, near_km: spot && KMS.includes(km as number) ? (km as number) : null });
  if (old) run(db, `UPDATE users SET ${Object.keys(row).map((k) => `${k}=?`).join(", ")} WHERE id=?`, ...Object.values(row), id);
  else insert(db, "users", { id, cohort: "demo", ...row, created_at: Date.now() });
  return getUser(db, id);
}

const TARGETS: Record<string, "posts" | "replies" | "messages"> = { post: "posts", reply: "replies", message: "messages" };
const target = (db: DB, kind: string, id: number) => {
  if (kind === "photo") return { table: "media" as const, row: one<Content & { to_id?: number }>(db, "SELECT id, user_id, NULL text, NULL media_id, 0 hidden, NULL deleted_at, created_at FROM media WHERE id=? AND purpose='photo'", id) };
  const table = Object.hasOwn(TARGETS, kind) ? TARGETS[kind] : fail(422, "신고할 내용을 다시 골라 주세요.");
  return { table, row: one<Content & { to_id?: number }>(db, `SELECT * FROM ${table} WHERE id=?`, id) };
};

// 음성 파일은 요청할 때마다 볼 권한을 다시 확인한다.
export function readableMedia(db: DB, me: User, id: number): Media {
  const m = one<Media>(db, "SELECT * FROM media WHERE id=?", id);
  if (!m) return fail(404, "목소리를 찾지 못했어요.");
  if (m.user_id === me.id) return m;
  if (m.purpose === "photo") {
    const u = getUser(db, m.user_id);
    const reported = me.role === "admin" && one(db, "SELECT 1 FROM reports WHERE kind='photo' AND target=? AND status='open'", id);
    return reported || (u && u.cohort === me.cohort && !blocked(db, me.id, u.id) && photoFor(me, u) === id) ? m : fail(403, "볼 수 없는 사진이에요.");
  }
  // 신분증은 확인을 기다리는 동안 운영자만 본다.
  if (m.purpose === "id") return me.role === "admin" && one(db, "SELECT 1 FROM users WHERE id_photo=? AND id_state='pending'", id) ? m : fail(403, "볼 수 없는 사진이에요.");
  if (m.purpose === "snap") {
    const p = one<Post>(db, "SELECT * FROM posts WHERE photo_id=?", id);
    const reported = p && me.role === "admin" && one(db, "SELECT 1 FROM reports WHERE kind='post' AND target=? AND status='open'", p.id);
    return reported || visible(db, me, p) ? m : fail(403, "볼 수 없는 사진이에요.");
  }
  const find = (t: string) => one<Content & { to_id: number; status: string; post_id: number }>(db, `SELECT * FROM ${t} WHERE media_id=?`, id);
  const [post, reply, message] = [find("posts"), find("replies"), find("messages")];
  if (me.role === "admin") {
    for (const [kind, row] of Object.entries({ post, reply, message })) {
      if (row && one(db, "SELECT 1 FROM reports WHERE kind=? AND target=? AND status='open'", kind, row.id)) return m;
    }
  }
  if (visible(db, me, post)) return m;
  if (reply && visible(db, me, reply)) {
    getPost(db, me, reply.post_id);
    return m;
  }
  if (message && message.to_id === me.id && visible(db, me, message)) return m;
  return fail(403, "들을 수 없는 목소리예요.");
}

// 말로 쓴 편지를 AI에 보내기 전에 동의, 길이, 하루 횟수를 확인한다. 친구가 보낸 편지는 보내지 않는다.
export function tidyInput(db: DB, me: User | undefined, b: Body): string {
  if (!me) return fail(401, "먼저 회원을 골라 주세요.");
  member(me);
  if (!agreedTo(me.tidy_chat_at)) fail(403, "AI가 말씀을 정리하는 데 먼저 동의해 주세요.");
  const said = str(b.text, 1000) || fail(422, "정리할 말씀이 없어요.");
  const today = all<{ created_at: number }>(db, "SELECT created_at FROM events WHERE user_id=? AND name='tidy'", me.id).filter((e) => kstDay(e.created_at) === kstDay(Date.now()));
  if (today.length >= 30) fail(429, "오늘은 AI 정리를 많이 쓰셨어요. 내일 다시 쓸 수 있어요.");
  log(db, me.id, "tidy", null);
  return said;
}

// 가입할 때 하신 말씀을 분류하기 전에 확인한다. 아직 회원이 아니라서 하루 전체 횟수로 막는다. 말씀은 저장하지 않는다.
export function sortInput(db: DB, b: Body): { kind: Kind; said: string; known: string[] } {
  const kind = b.kind === "likes" || b.kind === "friend" ? b.kind : fail(422, "질문을 다시 골라 주세요.");
  const said = str(b.text, 1000) || fail(422, "말씀을 다시 들려주세요.");
  const today = all<{ created_at: number }>(db, "SELECT created_at FROM events WHERE user_id=0 AND name='sort'").filter((e) => kstDay(e.created_at) === kstDay(Date.now()));
  if (today.length >= 300) fail(429, "지금은 말씀을 적지 못했어요. 한 번 더 말씀해 주세요.");
  log(db, 0, "sort", null);
  // 다른 회원이 만든 분류도 함께 써야 뜻이 같은 분끼리 이어진다.
  const known = [...new Set(all<User>(db, "SELECT * FROM users WHERE status='active' ORDER BY id").flatMap(kind === "likes" ? tags : wants))].filter((t) => isTag(t) && t !== ANY.likes && t !== ANY.friend).slice(0, 60);
  return { kind, said, known };
}

// 글을 구글 음성(lib/voice.ts)으로 읽기 전에 길이와 하루 횟수를 확인한다. 글은 저장하지 않는다. 막히면 화면이 기기 음성으로 읽는다.
// personal은 편지나 가입 때 말씀처럼 AI 회사로 보내는 데 따로 동의받지 않은 글이다. 동의 화면을 건너뛰는 발표용 데모에서만 보낸다.
// 숫자는 가정이다. 횟수는 서버 메모리에만 둔다.
export const VOICE_LIMIT = { each: 200, all: 1000 };
const voices = { day: "", all: 0, each: new Map<string, number>() };
export function voiceInput(who: string, b: Body): { text: string; slow: boolean } {
  const text = typeof b.text === "string" ? b.text.trim() : "";
  if (!text || text.length > 2000) fail(422, "읽을 수 없는 글이에요.");
  if (b.personal === true && !skipId()) fail(403, "이 글은 기기의 음성으로 읽어요.");
  const day = kstDay(Date.now());
  if (voices.day !== day) Object.assign(voices, { day, all: 0, each: new Map() });
  const used = voices.each.get(who) ?? 0;
  if (used >= VOICE_LIMIT.each || voices.all >= VOICE_LIMIT.all) fail(429, "오늘은 기기의 음성으로 읽어요.");
  voices.each.set(who, used + 1);
  voices.all++;
  return { text, slow: b.slow === true };
}

// AI 캐릭터와의 대화. 내용은 저장하지 않고 횟수만 센다. 최근 스무 마디만 보낸다.
// 회원의 하루 횟수(each)는 대답을 받았을 때만 센다. 보낸 횟수(tries)는 AI가 계속 실패할 때 끝없이 부르지 않게 막는다. 숫자는 가정이다.
export const TALK_LIMIT = { each: 50, tries: 100 };
// 봄이에게 보낼 말. 가장 최근 20줄만 보낸다.
function talkLines(b: Body): Line[] {
  const all_ = Array.isArray(b.lines) ? (b.lines as unknown[]) : [];
  const lines = all_.slice(-20).map((x): Line => {
    const l = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
    return { me: l.me === true, text: str(l.text, l.me === true ? 500 : 600) || fail(422, "말씀을 다시 들려주세요.") };
  });
  while (lines.length && !lines[0].me) lines.shift();
  if (!lines.at(-1)?.me) fail(422, "말씀을 다시 들려주세요.");
  return lines;
}

// 가입하지 않은 손님도 봄이와 이야기할 수 있다. 회원이면 회원 규칙을 따른다.
export function talkInput(db: DB, me: User | undefined, b: Body, guest?: string): Line[] {
  if (!me) return guestTalk(b, guest);
  member(me);
  if (!agreedTo(me.talk_at)) fail(403, "이야기를 AI 회사로 보내는 데 먼저 동의해 주세요.");
  const lines = talkLines(b);
  const today = (name: string) => all<{ created_at: number }>(db, "SELECT created_at FROM events WHERE user_id=? AND name=?", me.id, name).filter((e) => kstDay(e.created_at) === kstDay(Date.now())).length;
  if (today("talk") >= TALK_LIMIT.each) fail(429, `오늘 이야기할 수 있는 ${TALK_LIMIT.each}번을 다 쓰셨어요. 내일 다시 이야기할 수 있어요.`);
  if (today("talk_try") >= TALK_LIMIT.tries) fail(429, "오늘은 이야기하기가 어려워요. 내일 다시 눌러 주세요.");
  log(db, me.id, "talk_try", null);
  return lines;
}
// 대답을 받은 뒤에 부른다.
export const talked = (db: DB, me: User) => log(db, me.id, "talk", null);

// 봄이에게 들려준 이야기를 인생 이야기에 적기 전에 확인한다. 회원만 쓴다. 대화 자체는 저장하지 않는다. 대답마다 한 번까지 적을 수 있게 대화 횟수와 맞췄다(가정).
export const BOOK_LIMIT = TALK_LIMIT.each;
type BookRow = { text: string; covered: string; shared: number; sample: number };
const bookOf = (db: DB, me: User) => one<BookRow>(db, "SELECT * FROM book WHERE user_id=?", me.id);
// 인생 이야기에 아직 담기지 않은 것. 봄이가 이것을 여쭤본다.
export const bookLeft = (db: DB, me: User) => { const had = themesIn(JSON.parse(bookOf(db, me)?.covered ?? "[]")); return THEMES.filter((t) => !had.includes(t)); };
export function bookInput(db: DB, me: User | undefined, b: Body): { old: string; lines: Line[] } {
  if (!me) return fail(401, "가입하시면 인생 이야기에 남길 수 있어요.");
  member(me);
  if (!agreedTo(me.talk_at)) fail(403, "이야기를 AI 회사로 보내는 데 먼저 동의해 주세요.");
  const given = Array.isArray(b.lines) ? (b.lines as Line[]) : [];
  const lines = keepable(talkLines({ lines: given.slice(0, given.findLastIndex((l) => l?.me === true) + 1) }));
  if (!lines.some((l) => l.me)) fail(422, "남길 이야기가 없어요.");
  const today = all<{ created_at: number }>(db, "SELECT created_at FROM events WHERE user_id=? AND name='book'", me.id).filter((e) => kstDay(e.created_at) === kstDay(Date.now()));
  if (today.length >= BOOK_LIMIT) fail(429, "오늘은 인생 이야기에 많이 적었어요. 내일 다시 적을 수 있어요.");
  log(db, me.id, "book", null);
  return { old: bookOf(db, me)?.text ?? "", lines };
}
// 정리한 글을 저장한다. 정리하는 사이에 글을 지우거나 바꾸셨거나, 동의를 거두거나 떠나셨으면 저장하지 않는다.
// 글이 바뀌면 자녀에게 보여주기는 꺼진다. 새 글을 보고 다시 고르신다.
export function keepBook(db: DB, id: number, old: string, d: Draft | null): boolean {
  const me = getUser(db, id);
  if (!d || !me || me.status !== "active" || !agreedTo(me.talk_at) || (bookOf(db, me)?.text ?? "") !== old) return false;
  if (d.text !== old) run(db, "INSERT INTO book (user_id, text, covered, updated_at) VALUES (?,?,?,?) ON CONFLICT (user_id) DO UPDATE SET text=excluded.text, covered=excluded.covered, shared=0, updated_at=excluded.updated_at", id, d.text, JSON.stringify(d.covered), Date.now());
  return true;
}

// 이웃에게 닿는 일은 동의와 본인 확인을 마친 회원만 한다. 읽기, 거절, 신고, 차단, 지우기는 막지 않는다.
// 발표용 데모(개발 서버와 OPEN_DEMO=1 배포)에서는 본인 확인을 건너뛴다. REQUIRE_ID=1이면 데모에서도 확인한다. 그 밖의 배포에서는 늘 확인한다.
// 실제 사용자를 받는 서버(TTOBOM_REAL=1)에서는 신분증을 받지 않고 동의만 받는다(사용자가 2026-12-31에 결정). 초대한 분만 들어온다.
const skipId = () => !real() && process.env.REQUIRE_ID !== "1" && (process.env.NODE_ENV !== "production" || process.env.OPEN_DEMO === "1");
// 발표용 데모에서는 음성 인식과 AI로 보내는 것에 대한 동의 화면도 건너뛴다(봄이와 이야기하는 손님은 빼고). 동의한 것으로 기록하지는 않는다. 실제 이용자에게는 늘 여쭙는다.
const agreedTo = (at: number | null) => skipId() || !!at;
const verified = (u: User) => skipId() || u.role === "admin" || (u.id_state === "verified" && !!u.consent_at);
export const outward = (me: User) => (verified(me) ? undefined : fail(403, real() ? "이웃과 이야기하시려면 먼저 동의해 주세요." : "이웃과 이야기하시려면 먼저 본인 확인을 해 주세요."));
const OUTWARD = ["POST posts", "PATCH posts/:id", "POST posts/:id/replies", "PATCH replies/:id", "POST posts/:id/cheer", "POST connections", "PATCH connections/:id", "POST mailbox/:id/letters"];
// 손님 제한. 누구나 쓸 수 있어 AI 사용료가 계속 나갈 수 있으므로 브라우저마다, 그리고 손님 전체로 하루 횟수를 막는다.
// 숫자는 가정이며 팀이 정한다. 쿠키를 지우면 브라우저 제한은 풀리므로 전체 제한이 꼭 있어야 한다.
// 기록은 서버 메모리에만 두고 대화 내용은 남기지 않는다.
const guests = ((globalThis as unknown as { demoGuests?: { day: string; all: number; each: Map<string, number> } }).demoGuests ??= { day: "", all: 0, each: new Map() });
function guestTalk(b: Body, guest?: string): Line[] {
  if (!guest) fail(401, "잠시 뒤에 다시 시도해 주세요.");
  // 손님은 회원 정보가 없어 동의를 저장하지 못한다. 화면에서 그때그때 받는다. 누구나 들어올 수 있으므로 발표용 데모에서도 건너뛰지 않는다.
  if (b.agree !== true) fail(403, "이야기를 AI 회사로 보내는 데 먼저 동의해 주세요.");
  const lines = talkLines(b);
  const day = kstDay(Date.now());
  if (guests.day !== day) Object.assign(guests, { day, all: 0, each: new Map() });
  const used = guests.each.get(guest!) ?? 0;
  if (used >= GUEST_LIMIT.each) fail(429, "오늘은 이야기를 많이 나눴어요. 가입하시면 더 이야기할 수 있어요.");
  if (guests.all >= GUEST_LIMIT.all) fail(429, "오늘은 손님 이야기가 많아 쉬고 있어요. 가입하시면 이야기할 수 있어요.");
  guests.each.set(guest!, used + 1);
  guests.all++;
  return lines;
}

type Ctx = { db: DB; me: User; id: number; b: Body };
const admin = (me: User) => (me.role === "admin" ? undefined : fail(403, "운영자만 볼 수 있어요."));
const member = (me: User) => (me.role === "member" ? undefined : fail(403, "회원 계정으로 이용해 주세요."));

// 시연용 배포는 서버가 여러 대라 읽은 소식을 브라우저에도 적어 둔다(lib/http.ts). 브라우저에 적힌 것과 똑같이 맞춰, 같은 가상 회원을 쓰는 다른 사람이 읽은 것과 섞이지 않게 한다.
const NEWS_ID = /^[\w-]{1,60}$/;
export const newsRead = (db: DB, id: number) => all<{ news: string }>(db, "SELECT news FROM welfare_reads WHERE user_id=? ORDER BY at DESC, news LIMIT 60", id).map((r) => r.news);
export function setNewsRead(db: DB, id: number, news: string[]) {
  run(db, "DELETE FROM welfare_reads WHERE user_id=?", id);
  for (const n of news.slice(0, 60)) if (NEWS_ID.test(n)) run(db, "INSERT OR IGNORE INTO welfare_reads (user_id, news, at) VALUES (?,?,?)", id, n, Date.now());
}

// 복지 소식 알리미가 보낸 소식과 아직 보지 않았는지
const welfare = (db: DB, me: User) => {
  const seen = new Set(all<{ news: string }>(db, "SELECT news FROM welfare_reads WHERE user_id=?", me.id).map((r) => r.news));
  return welfareFor(db, me, welfareNow(Date.now()).map((w) => ({ ...w, checked: CHECKED }))).map((w) => ({ ...w, unread: !seen.has(w.id), job: isJob(w.id) }));
};

// 솜뭉치 톡톡 순위. 한 판이라도 마친 회원의 별명과 최고 점수만 보인다. 떠났거나 나와 차단한 이웃은 빼고 센다. 점수가 같으면 먼저 낸 회원이 앞이다.
function ranking(db: DB, me: User) {
  const list = all<{ id: number; nick: string; score: number }>(db, "SELECT u.id, u.nick, r.score FROM game_rank r JOIN users u ON u.id=r.user_id WHERE u.cohort=? AND u.status='active' AND u.role='member' ORDER BY r.score DESC, r.at, u.id", me.cohort)
    .filter((r) => r.id === me.id || !blocked(db, me.id, r.id))
    .map((r, i) => ({ place: i + 1, nick: r.nick, score: r.score, me: r.id === me.id, sample: SAMPLE_RANKS.some(([id]) => id === r.id) }));
  return { top: list.slice(0, 3), mine: list.find((r) => r.me) ?? null, ready: verified(me) };
}

export const GUEST_ROUTES = ["GET home"];
const routes: Record<string, (c: Ctx) => unknown> = {
  "GET home": ({ db, me }) => ({
    care: me?.role === "member" ? careView(db, me.id) : null,
  }),
  "PATCH me": ({ db, me, b }) => {
    member(me);
    const p = profile(b);
    if (one(db, "SELECT 1 FROM users WHERE nick=? AND status='active' AND id<>?", p.nick, me.id)) fail(409, "이미 있는 별명이에요. 다른 별명을 적어 주세요.");
    run(db, "UPDATE users SET nick=?, interests=?, relation=?, gu=?, show_gu=?, recommend=?, talk_time=NULL, age=NULL, show_age=0 WHERE id=?", ...Object.values(p), me.id);
    if (!p.recommend) run(db, "UPDATE users SET lat=NULL, lng=NULL, near_km=NULL WHERE id=?", me.id); // 이웃 소개를 끄면 위치도 지운다
    return { ok: true };
  },
  "DELETE me": ({ db, me }) => {
    member(me);
    for (const t of ["posts", "replies", "messages"] as const) for (const r of all<Content>(db, `SELECT * FROM ${t} WHERE user_id=?`, me.id)) erase(db, t, r);
    for (const m of all<Media>(db, "SELECT * FROM media WHERE user_id=?", me.id)) dropMedia(db, m.id);
    for (const t of ["cheers", "care", "steps", "care_alerts", "meds", "med_logs", "welfare_reads", "welfare_sent", "game_rank", "book"]) run(db, `DELETE FROM ${t} WHERE user_id=?`, me.id);
    run(db, "UPDATE connections SET status='removed', greeting=NULL WHERE a=? OR b=?", me.id, me.id);
    run(db, "UPDATE users SET status='left', nick='떠난 이웃', interests='[]', relation=NULL, talk_time=NULL, gu=NULL, show_gu=0, age=NULL, show_age=0, recommend=0, id_state=NULL, consent_at=NULL, lat=NULL, lng=NULL, near_km=NULL WHERE id=?", me.id);
    run(db, "UPDATE invites SET user_id=NULL, agreed_at=NULL WHERE user_id=?", me.id); // 다시 오시면 동의부터 새로 받는다
    return { ok: true };
  },
  // 가까운 이웃을 찾을 위치. 기기에서 뭉뚱그려 보내지만 서버도 한 번 더 뭉뚱그린다. 가장 최근 것 하나만 두고 지나온 곳은 남기지 않는다. 앱을 열어 위치를 새로 고치면 넓힌 거리도 3km로 돌아간다.
  "POST me/spot": ({ db, me, b }) => {
    member(me);
    if (b.on === false) run(db, "UPDATE users SET lat=NULL, lng=NULL, near_km=NULL WHERE id=?", me.id);
    else if (b.km !== undefined) {
      if (me.lat === null) fail(409, "먼저 위치를 켜 주세요.");
      run(db, "UPDATE users SET near_km=? WHERE id=?", KMS.includes(b.km as number) ? (b.km as number) : fail(422, "거리를 다시 골라 주세요."), me.id);
    } else {
      if (!isSpot(b.lat, b.lng)) fail(422, "위치를 다시 확인해 주세요.");
      const s = blur({ lat: b.lat as number, lng: b.lng as number });
      run(db, "UPDATE users SET lat=?, lng=?, near_km=? WHERE id=?", s.lat, s.lng, START_KM, me.id);
    }
    return { ok: true };
  },

  "POST me/agree": ({ db, me, b }) => {
    member(me);
    if (b.share !== true || (b.card !== true && !real())) fail(422, real() ? "이웃에게 보여주는 데 동의해 주세요." : "두 가지에 모두 동의해 주세요.");
    run(db, "UPDATE users SET consent_at=?, recommend=? WHERE id=?", Date.now(), b.meet === true || me.recommend ? 1 : 0, me.id);
    if (real()) run(db, "UPDATE users SET id_state='verified' WHERE id=?", me.id);
    return { ok: true };
  },
  // 시연용: 견본 신분증은 보관하지 않고 바로 확인된 것으로 한다. 실제 서비스에서는 뺀다.
  "POST me/id-sample": ({ db, me }) => {
    member(me);
    if (real()) fail(403, "시연용 데모에서만 쓸 수 있어요.");
    if (!me.consent_at) fail(403, "신분증 사진을 보관하는 데 먼저 동의해 주세요.");
    dropMedia(db, me.id_photo);
    run(db, "UPDATE users SET id_state='verified' WHERE id=?", me.id);
    return { ok: true };
  },
  "DELETE me/id": ({ db, me }) => {
    member(me);
    dropMedia(db, me.id_photo);
    run(db, "UPDATE users SET id_state=NULL, consent_at=NULL, recommend=0 WHERE id=?", me.id);
    return { ok: true };
  },
  "DELETE me/photo": ({ db, me }) => {
    dropMedia(db, me.photo_id);
    return { ok: true };
  },

  // 말을 글로 바꾸려면 목소리가 외부로 나가므로 따로 동의받고 언제든 거둘 수 있게 한다.
  "POST me/speech": ({ db, me, b }) => {
    // all은 세 가지를 모두 알린 화면(components/voice-consent.tsx)에서 받은 동의라, 편지 글 정리와 AI 대화까지 함께 켠다. 거두면 모두 꺼진다.
    // 전에 일부만 동의한 회원은 나머지가 필요할 때 그 화면을 한 번 더 본다.
    run(db, "UPDATE users SET speech_at=? WHERE id=?", b.on === true ? Date.now() : null, me.id);
    if (b.on !== true || b.tidyLetter === true || b.all === true) run(db, "UPDATE users SET tidy_chat_at=? WHERE id=?", b.on === true ? Date.now() : null, me.id);
    if (b.on !== true || b.all === true) run(db, "UPDATE users SET talk_at=? WHERE id=?", b.on === true ? Date.now() : null, me.id);
    return { ok: true };
  },
  "POST me/talk": ({ db, me, b }) => {
    member(me);
    run(db, "UPDATE users SET talk_at=? WHERE id=?", b.on === true ? Date.now() : null, me.id);
    if (b.on === true && b.speech === true) run(db, "UPDATE users SET speech_at=? WHERE id=?", Date.now(), me.id);
    return { ok: true };
  },

  // 취미 이야기방: 회원이 올린 아무 이야기와 취미, 옛날 사진, 그때 그 부산에 답한 이야기를 한데 모은다.
  "GET memory": ({ db, me }) => ({
    posts: all<Post>(db, "SELECT * FROM posts WHERE room IS NOT NULL OR prompt_id IN (SELECT id FROM prompts WHERE kind='memory') ORDER BY created_at DESC").filter((p) => visible(db, me, p)).map((p) => viewPost(db, me, p)),
    topic: pickDay(TOPICS, Date.now()), // 오늘의 이야깃거리
  }),
  "POST posts": ({ db, me, b }) => {
    member(me);
    const req_key = reqKey(b);
    const dup = one<Post>(db, "SELECT * FROM posts WHERE user_id=? AND req_key=?", me.id, req_key);
    if (dup) return { id: dup.id };
    const prompt_id = b.promptId === undefined || b.promptId === null ? null : (one<{ id: number }>(db, "SELECT id FROM prompts WHERE id=? AND kind IN ('memory', 'daily')", Number(b.promptId) || 0) ?? fail(422, "이야깃거리를 다시 골라 주세요.")).id;
    const room = b.room === undefined || b.room === null ? null : typeof b.room === "string" && Object.hasOwn(ROOMS, b.room) ? b.room : fail(422, "어떤 이야기인지 다시 골라 주세요.");
    // 고민방을 없앴으므로 이야기방에만 올린다. 이야깃거리에 답한 글은 그 주제의 갈래로 들어가므로 갈래를 따로 받지 않는다.
    if (!room === !prompt_id) fail(422, "올릴 곳을 다시 골라 주세요.");
    let photo_id: number | null = null;
    if (b.photoId !== undefined && b.photoId !== null) {
      const m = one<Media>(db, "SELECT * FROM media WHERE id=?", Number(b.photoId) || 0);
      if (!m || m.user_id !== me.id) return fail(403, "본인이 고른 사진만 올릴 수 있어요.");
      if (!room || m.purpose !== "snap" || m.used) return fail(422, "이 사진은 쓸 수 없어요. 다시 골라 주세요.");
      photo_id = m.id;
    }
    const id = insert(db, "posts", { user_id: me.id, prompt_id, room: room ?? DAILY.find((t) => t.id === prompt_id)?.room ?? null, photo_id, ...content(db, me, b), req_key, created_at: Date.now() });
    if (photo_id) run(db, "UPDATE media SET used=1 WHERE id=?", photo_id);
    log(db, me.id, "post", id);
    return { id };
  },
  "GET posts/:id": ({ db, me, id }) => {
    const p = getPost(db, me, id);
    run(db, "UPDATE replies SET read_at=? WHERE post_id=? AND to_id=? AND read_at IS NULL", Date.now(), id, me.id);
    const replies = all<Content & { to_id: number }>(db, "SELECT * FROM replies WHERE post_id=? ORDER BY created_at", id)
      .filter((r) => visible(db, me, r)).map((r) => ({ id: r.id, author: card(db, r.user_id, me), to: card(db, r.to_id), text: r.text, voice: voice(db, r.media_id), at: r.created_at }));
    return { ...viewPost(db, me, p), question: one<{ text: string }>(db, "SELECT text FROM prompts WHERE id=?", p.prompt_id)?.text, list: replies };
  },
  // 글만 고친다. 올린 때와 사진, 받은 꽃과 댓글은 그대로 둔다.
  "PATCH posts/:id": ({ db, me, id, b }) => {
    const p = getPost(db, me, id);
    if (p.user_id !== me.id) fail(403, "내가 쓴 이야기만 고칠 수 있어요.");
    if (!p.text) fail(422, "목소리로 올린 이야기는 고칠 수 없어요.");
    run(db, "UPDATE posts SET text=? WHERE id=?", str(b.text, 500) || fail(422, "이야기를 써 주세요."), id);
    return { ok: true };
  },
  "DELETE posts/:id": ({ db, me, id }) => {
    const p = getPost(db, me, id);
    if (p.user_id !== me.id) fail(403, "내가 쓴 이야기만 지울 수 있어요.");
    erase(db, "posts", p);
    return { ok: true };
  },
  // 한 사람이 글 하나에 마음 하나만 보낸다. 다른 것을 누르면 바뀌고, kind가 null이면 거둔다.
  "POST posts/:id/cheer": ({ db, me, id, b }) => {
    member(me);
    const p = getPost(db, me, id);
    if (p.user_id === me.id) fail(422, "내 이야기에는 누를 수 없어요.");
    if (b.kind === null) run(db, "DELETE FROM cheers WHERE post_id=? AND user_id=?", id, me.id);
    else if (typeof b.kind === "string" && Object.hasOwn(CHEERS, b.kind)) run(db, "INSERT INTO cheers (post_id, user_id, kind) VALUES (?,?,?) ON CONFLICT (post_id, user_id) DO UPDATE SET kind=excluded.kind", id, me.id, b.kind);
    else fail(422, "다시 눌러 주세요.");
    return cheersOf(db, me, id);
  },
  "POST posts/:id/replies": ({ db, me, id, b }) => {
    const p = getPost(db, me, id);
    const req_key = reqKey(b);
    const dup = one<Content>(db, "SELECT * FROM replies WHERE user_id=? AND req_key=?", me.id, req_key);
    if (dup) return { id: dup.id };
    let to = p.user_id;
    if (b.toReply) {
      const r = one<Content>(db, "SELECT * FROM replies WHERE id=? AND post_id=?", Number(b.toReply) || 0, id);
      if (!r || !visible(db, me, r)) return fail(404, "답할 이야기를 찾지 못했어요.");
      to = r.user_id;
    }
    if (to === me.id) fail(422, "답할 이웃을 골라 주세요.");
    peer(db, me, to);
    const rid = insert(db, "replies", { post_id: id, user_id: me.id, to_id: to, ...content(db, me, b), req_key, created_at: Date.now() });
    log(db, me.id, "reply", rid);
    return { id: rid };
  },
  // 글만 고친다. 받는 분과 올린 때, 함께 올린 목소리는 그대로 둔다.
  "PATCH replies/:id": ({ db, me, id, b }) => {
    const r = one<Content & { post_id: number }>(db, "SELECT * FROM replies WHERE id=?", id);
    if (!r || !visible(db, me, r)) return fail(404, "지워졌거나 볼 수 없는 댓글이에요.");
    if (r.user_id !== me.id) fail(403, "내가 쓴 댓글만 고칠 수 있어요.");
    getPost(db, me, r.post_id);
    if (!r.text) fail(422, "목소리로 올린 댓글은 고칠 수 없어요.");
    run(db, "UPDATE replies SET text=? WHERE id=?", str(b.text, 500) || fail(422, "댓글을 써 주세요."), id);
    return { ok: true };
  },
  "DELETE replies/:id": ({ db, me, id }) => {
    const r = one<Content>(db, "SELECT * FROM replies WHERE id=? AND deleted_at IS NULL", id) ?? fail(404, "이미 지운 답장이에요.");
    if (r.user_id !== me.id) fail(403, "내가 쓴 답장만 지울 수 있어요.");
    erase(db, "replies", r);
    return { ok: true };
  },

  "GET friends": ({ db, me }) => {
    const mine = all<Conn>(db, "SELECT * FROM connections WHERE a=? OR b=? ORDER BY updated_at DESC", me.id, me.id).filter((c) => !blocked(db, c.a, c.b));
    return {
      on: !!me.recommend,
      requests: mine.filter((c) => c.status === "pending" && c.requester !== me.id).map((c) => ({ id: c.id, user: card(db, c.requester, me), greeting: c.greeting })),
      picks: recommend(db, me),
      friends: mine.filter((c) => c.status === "accepted").map((c) => ({ id: c.id, user: card(db, other(c, me.id), me) })),
      // 거절 여부는 신청한 사람에게 알리지 않는다.
      sent: mine.filter((c) => c.requester === me.id && ["pending", "rejected"].includes(c.status) && Date.now() - c.updated_at < 30 * DAY).map((c) => ({ id: c.id, user: card(db, other(c, me.id), me) })),
    };
  },
  // 한 사람씩 넘겨 보는 화면. 친구 탭과 같은 하루 세 명이며, 이웃이 공개에 동의한 것만 담는다.
  "GET meet": ({ db, me }) => {
    member(me);
    return {
      on: !!me.recommend,
      picks: recommend(db, me).map((p) => {
        const u = getUser(db, p.id)!;
        const km = reach(me) ? kmTo(me, u) : null;
        return { ...p, photo: photoFor(me, u), interests: tags(u), gu: u.show_gu ? u.gu : null, km: km === null ? null : band(km) };
      }),
    };
  },
  "POST picks/:id": ({ db, me, id, b }) => {
    const state = b.action === "hide" ? "hidden" : "later";
    run(db, "UPDATE picks SET state=? WHERE user_id=? AND target=? AND day=?", state, me.id, id, kstDay(Date.now()));
    return { ok: true };
  },
  "POST connections": ({ db, me, b }) => {
    member(me);
    const u = peer(db, me, Number(b.userId) || 0);
    if (u.id === me.id || u.role !== "member") fail(422, "인사할 이웃을 다시 골라 주세요.");
    const greeting = str(b.greeting, 200) || ""; // 새 이웃 만나기에서는 인사말 없이 요청만 보낸다
    // 화면에서는 묻지 않는다. 답이 없으면 unknown이고, 지표에서 새 이웃으로 세지 않는다.
    const known = ["new", "known"].includes(b.known as string) ? (b.known as string) : "unknown";
    const old = conn(db, me.id, u.id);
    if (old?.status === "accepted") fail(409, "이미 친구예요.");
    if (old?.status === "pending") fail(409, old.requester === me.id ? "이미 친구 요청을 보냈어요." : "이분이 먼저 친구 요청을 보냈어요. 친구 탭에서 확인해 주세요.");
    if (tie(db, me, u.id).state !== "none") fail(409, "지금은 친구 요청을 보낼 수 없어요.");
    const today = all<{ created_at: number }>(db, "SELECT created_at FROM events WHERE user_id=? AND name='connect'", me.id).filter((e) => kstDay(e.created_at) === kstDay(Date.now()));
    if (today.length >= 3) fail(409, "친구 요청은 하루에 세 번까지 보낼 수 있어요. 내일 다시 만나요.");
    const now = Date.now();
    if (old) run(db, "UPDATE connections SET requester=?, status='pending', greeting=?, known=?, updated_at=? WHERE id=?", me.id, greeting, known, now, old.id);
    else insert(db, "connections", { a: Math.min(me.id, u.id), b: Math.max(me.id, u.id), requester: me.id, status: "pending", greeting, known, created_at: now, updated_at: now });
    log(db, me.id, "connect", u.id);
    return { ok: true };
  },
  "PATCH connections/:id": ({ db, me, id, b }) => {
    const c = one<Conn>(db, "SELECT * FROM connections WHERE id=?", id);
    if (!c || (c.a !== me.id && c.b !== me.id)) return fail(404, "친구 요청을 찾지 못했어요.");
    const set = (s: string) => run(db, "UPDATE connections SET status=?, updated_at=? WHERE id=?", s, Date.now(), id);
    if (b.action === "remove") {
      if (c.status !== "accepted") fail(409, "이미 친구가 아니에요.");
      set("removed");
      return { ok: true };
    }
    if (b.action !== "accept" && b.action !== "reject") fail(422, "수락이나 거절을 골라 주세요.");
    if (c.requester === me.id) fail(403, "신청을 받은 분만 답할 수 있어요.");
    if (c.status !== "pending") fail(409, "이미 답한 요청이에요.");
    peer(db, me, other(c, me.id));
    set(b.action === "accept" ? "accepted" : "rejected");
    // 수락하면 상대가 보낸 인사가 첫 편지가 된다. 요청에서 이미 읽었으므로 연 편지로 둔다. 인사 없이 온 요청이면 편지를 만들지 않는다.
    if (b.action === "accept" && c.greeting) insert(db, "messages", { connection_id: id, user_id: c.requester, to_id: me.id, text: c.greeting, read_at: Date.now(), created_at: Date.now() });
    return { ok: true };
  },

  "GET inbox": ({ db, me }) => ({
      steps: me.role === "member" && !real() ? mySteps(db, me.id) : null,
      replies: all<Content & { post_id: number; read_at: number | null }>(db, "SELECT * FROM replies WHERE to_id=? ORDER BY created_at DESC LIMIT 30", me.id)
        .filter((r) => visible(db, me, r) && visible(db, me, one<Post>(db, "SELECT * FROM posts WHERE id=?", r.post_id)))
        .map((r) => ({ id: r.id, postId: r.post_id, author: card(db, r.user_id, me), text: r.text, at: r.created_at, unread: !r.read_at })),
      // 내 글마다 받은 꽃. 최근에 받은 글부터 보여주고, 숫자로 알리지는 않는다.
      flowers: all<Post & { newest: number }>(db, "SELECT p.*, MAX(c.rowid) newest FROM posts p JOIN cheers c ON c.post_id=p.id AND c.kind='like' WHERE p.user_id=? GROUP BY p.id ORDER BY newest DESC LIMIT 10", me.id)
        .filter((p) => visible(db, me, p))
        .map((p) => ({ id: p.id, text: p.text, from: all<{ id: number; nick: string }>(db, "SELECT u.id, u.nick FROM cheers c JOIN users u ON u.id=c.user_id WHERE c.post_id=? AND c.kind='like' AND u.status='active' ORDER BY c.rowid DESC", p.id).filter((u) => !blocked(db, me.id, u.id)).map((u) => u.nick) }))
        .filter((p) => p.from.length),
  }),
  // 친구별 편지함 목록. 열지 않은 편지는 몇 통인지만 알린다. reply는 받은 편지를 읽고 아직 답장하지 않은 상태다.
  "GET mailbox": ({ db, me }) => {
    const mine = all<Conn>(db, "SELECT * FROM connections WHERE a=? OR b=? ORDER BY updated_at DESC", me.id, me.id).filter((c) => !blocked(db, c.a, c.b));
    const news = welfare(db, me);
    return {
      welfare: { last: news.at(-1)?.title ?? null, at: news.at(-1)?.at ?? null, unread: news.filter((w) => w.unread).length },
      boxes: mine.filter((c) => c.status === "accepted").flatMap((c) => {
        const list = lettersOf(db, me, c.id).filter(shown);
        const last = list.at(-1);
        if (!last && one(db, "SELECT 1 FROM events e JOIN messages m ON m.id=e.target WHERE e.user_id=? AND e.name='leave' AND m.connection_id=?", me.id, c.id)) return []; // 나간 대화방은 새 편지가 오가면 다시 나온다
        const n = list.filter((m) => m.to_id === me.id && !m.read_at).length;
        return { id: c.id, user: card(db, other(c, me.id), me), last: !last ? "아직 주고받은 편지가 없어요." : n ? "새 편지가 왔어요." : (last.text ?? "예전에 남긴 목소리"), at: last?.when ?? null, unread: n, reply: !n && last?.to_id === me.id };
      }).sort((x, y) => (y.at ?? 0) - (x.at ?? 0)),
    };
  },
  // 편지함. 아직 열지 않은 편지는 내용을 보내지 않고, 열 때만 읽은 것으로 적는다.
  "GET mailbox/:id": ({ db, me, id }) => {
    const { to } = friendship(db, me, id);
    const list = lettersOf(db, me, id);
    const end = list.at(-1)?.id;
    return {
      user: card(db, to.id, me),
      wait: waiting(db, me, id),
      // 친구가 보낸 편지가 배달되는 중이다. 내용과 보낸 때는 알리지 않는다.
      coming: all<Letter>(db, "SELECT * FROM messages WHERE connection_id=? AND to_id=?", id, me.id).some((m) => shown(m) && arrival(m) > Date.now()),
      letters: list.filter(shown).reverse().map((m) => {
        const mine = m.user_id === me.id;
        const sealed = !mine && !m.read_at;
        // 음성은 편지로 바뀌기 전에 남긴 대화에만 있다.
        return { id: m.id, mine, erasable: mine && m.id === end && !m.read_at, sealed, text: sealed ? null : m.text, voice: sealed ? null : voice(db, m.media_id), at: m.when, arrives: mine && arrival(m) > Date.now() ? arrival(m) : null };
      }),
    };
  },
  "POST mailbox/:id/letters": ({ db, me, id, b }) => {
    const { to } = friendship(db, me, id);
    const req_key = reqKey(b);
    const dup = one<Content>(db, "SELECT * FROM messages WHERE user_id=? AND req_key=?", me.id, req_key);
    if (dup) return { id: dup.id };
    if (b.mediaId !== undefined && b.mediaId !== null) fail(422, "편지는 글로만 보낼 수 있어요.");
    const text = str(b.text, 500) || fail(422, "편지 내용을 적어 주세요.");
    if (waiting(db, me, id)) fail(409, "답장은 한 번만 보낼 수 있어요. 친구의 편지가 오면 또 쓸 수 있어요.");
    return { id: insert(db, "messages", { connection_id: id, user_id: me.id, to_id: to.id, text, req_key, created_at: Date.now() }) };
  },
  // 누른 사람의 편지함에서만 사라진다. 친구 관계는 그대로다.
  "POST mailbox/:id/leave": ({ db, me, id }) => {
    friendship(db, me, id);
    const last = one<{ n: number | null }>(db, "SELECT MAX(id) n FROM messages WHERE connection_id=?", id)!.n;
    if (last) log(db, me.id, "leave", last);
    return { ok: true };
  },
  "POST letters/:id/open": ({ db, me, id }) => {
    const m = one<Letter>(db, "SELECT * FROM messages WHERE id=?", id);
    if (!m || m.to_id !== me.id || !visible(db, me, m)) return fail(404, "지워졌거나 볼 수 없는 편지예요.");
    friendship(db, me, m.connection_id);
    if (!lettersOf(db, me, m.connection_id).some((x) => x.id === m.id)) fail(404, "지워졌거나 볼 수 없는 편지예요.");
    if (!m.read_at) run(db, "UPDATE messages SET read_at=? WHERE id=?", Date.now(), id);
    return { ok: true };
  },
  // 보낸 사람이 지우면 받은 사람의 편지함에서도 사라진다.
  "DELETE letters/:id": ({ db, me, id }) => {
    const m = one<Letter>(db, "SELECT * FROM messages WHERE id=? AND deleted_at IS NULL", id) ?? fail(404, "이미 지운 편지예요.");
    if (m.user_id !== me.id) fail(403, "내가 쓴 편지만 지울 수 있어요.");
    if (m.id !== lettersOf(db, me, m.connection_id).at(-1)?.id) fail(409, "답장이 왔거나 지난 대화의 편지는 지울 수 없어요.");
    if (m.read_at) fail(409, "상대가 이미 읽은 편지는 지울 수 없어요.");
    erase(db, "messages", m);
    return { ok: true };
  },


  // 편지함 맨 위의 복지 소식 알리미. 읽기만 하는 대화방이라 보내는 주소가 없다.
  "GET welfare": ({ db, me }) => ({ items: welfare(db, me) }),
  // job을 보내면 그 탭(복지는 false, 일자리는 true)의 소식만 읽은 것으로 적는다.
  "POST welfare/read": ({ db, me, b }) => {
    for (const w of welfare(db, me)) if (w.unread && (typeof b.job !== "boolean" || w.job === b.job)) run(db, "INSERT OR IGNORE INTO welfare_reads (user_id, news, at) VALUES (?,?,?)", me.id, w.id, Date.now());
    return { ok: true };
  },

  "GET games/rank": ({ db, me }) => ranking(db, me),
  // 한 판을 마칠 때마다 부른다. 이웃에게 별명이 보이므로 본인 확인을 마친 회원의 점수만 남긴다.
  // 점수는 휴대전화에서 계산해 보내므로 서버가 진짜인지 확인하지 못한다. 상품이나 돈을 걸지 않는다.
  "POST games/rank": ({ db, me, b }) => {
    member(me);
    const score = Number.isInteger(b.score) && (b.score as number) > 0 && (b.score as number) < 10_000_000 ? (b.score as number) : fail(422, "점수를 읽지 못했어요.");
    if (verified(me)) run(db, "INSERT INTO game_rank (user_id, score, at) VALUES (?,?,?) ON CONFLICT (user_id) DO UPDATE SET score=excluded.score, at=excluded.at WHERE excluded.score>score", me.id, score, Date.now());
    return ranking(db, me);
  },

  // 안부 알림은 본인만 켜고 끌 수 있다. 운영자와 기관에는 보여 주지 않는다.
  "GET care": ({ db, me }) => {
    member(me);
    checkBook(db, me.id);
    return { ...careView(db, me.id), book: weeklyView(db, me.id) };
  },
  "POST care": ({ db, me, b }) => {
    member(me);
    // 걸음 수를 재거나 문자를 보내지 못한다. 켜 두고 믿으시면 위험하므로 실제 사용자에게는 받지 않는다.
    if (real()) fail(403, "자녀 안부 알림은 아직 준비하고 있어요.");
    if (b.on === false) {
      for (const t of ["care", "care_alerts"]) run(db, `DELETE FROM ${t} WHERE user_id=?`, me.id);
      return { ok: true };
    }
    const name = str(b.name, 10) || fail(422, "연락받을 자녀를 어떻게 부르시는지 적어 주세요.");
    const phone = str(b.phone, 20).replace(/\D/g, "");
    if (!/^01\d{8,9}$/.test(phone)) fail(422, "자녀의 휴대전화 번호를 확인해 주세요.");
    if (b.agree !== true || b.told !== true) fail(422, "두 가지 확인 사항에 모두 표시해 주세요.");
    run(db, "INSERT INTO care (user_id, on_, name, phone, consent_at) VALUES (?,1,?,?,?) ON CONFLICT (user_id) DO UPDATE SET on_=1, name=excluded.name, phone=excluded.phone, consent_at=excluded.consent_at", me.id, name, phone, Date.now());
    if (b.book === true) setWeekly(db, me.id, true); // 인생 이야기는 따로 고른 때만 보낸다
    return { ok: true };
  },
  "POST care/book": ({ db, me, b }) => {
    member(me);
    if (typeof b.on !== "boolean") fail(422, "보낼지 다시 골라 주세요.");
    return setWeekly(db, me.id, b.on === true) ? { ok: true } : fail(409, "자녀 연락처를 먼저 적어 주세요.");
  },
  "POST care/ok": ({ db, me }) => {
    run(db, "UPDATE care_alerts SET status='ok' WHERE user_id=? AND status='asked'", me.id);
    return { ok: true };
  },
  // 시연용: 가상 걸음 수를 넣고 저녁 8시와 밤 10시의 확인을 앞당겨 실행한다. 문자는 실제로 보내지 않는다.
  "POST care/demo": ({ db, me, b }) => {
    member(me);
    if (real()) fail(403, "시연용 데모에서만 쓸 수 있어요.");
    const day = kstDay(Date.now());
    if (b.step === "still" || b.step === "walk") {
      run(db, "DELETE FROM care_alerts WHERE user_id=? AND day=?", me.id, day);
      saveSteps(db, me.id, day, b.step === "still" ? 3 : 2140);
    } else if (b.step === "ask" || b.step === "wait") checkCare(db, me.id, kstTime(day, b.step === "ask" ? 20 : 22));
    else if (b.step === "week") checkBook(db, me.id, Date.now() + 8 * DAY);
    else fail(422, "시연 단계를 골라 주세요.");
    return careView(db, me.id);
  },

  // 나의 인생 이야기는 본인만 보고 지운다. 이웃, 운영자, 기관에는 보여주지 않는다. 자녀에게는 자녀 안부 알림에서 동의했을 때만 일주일마다 보낸다(lib/care.ts).
  "GET book": ({ db, me }) => {
    member(me);
    const p = bookOf(db, me);
    return { page: p ? { text: p.text, shared: !!p.shared, sample: !!p.sample } : null, to: bookTo(db, me.id) };
  },
  "PATCH book": ({ db, me, b }) => {
    member(me);
    if (typeof b.shared !== "boolean") fail(422, "보여줄지 다시 골라 주세요.");
    return run(db, "UPDATE book SET shared=? WHERE user_id=?", b.shared ? 1 : 0, me.id).changes ? { ok: true } : fail(404, "이야기를 찾지 못했어요.");
  },
  "DELETE book": ({ db, me }) => {
    member(me);
    run(db, "DELETE FROM book WHERE user_id=?", me.id);
    run(db, "UPDATE care SET book_msg=NULL WHERE user_id=?", me.id); // 문자에 담긴 글도 지운다
    return { ok: true };
  },

  "GET blocks": ({ db, me }) => all<{ blocked: number }>(db, "SELECT blocked FROM blocks WHERE blocker=?", me.id).map((x) => card(db, x.blocked)),
  "POST blocks": ({ db, me, b }) => {
    const u = getUser(db, Number(b.userId) || 0);
    if (!u || u.id === me.id || u.role !== "member" || u.cohort !== me.cohort) return fail(422, "차단할 이웃을 다시 골라 주세요.");
    run(db, "INSERT OR IGNORE INTO blocks (blocker, blocked, created_at) VALUES (?,?,?)", me.id, u.id, Date.now());
    const c = conn(db, me.id, u.id);
    if (c) run(db, "UPDATE connections SET status='removed', updated_at=? WHERE id=?", Date.now(), c.id);
    return { ok: true };
  },
  "DELETE blocks/:id": ({ db, me, id }) => {
    run(db, "DELETE FROM blocks WHERE blocker=? AND blocked=?", me.id, id);
    return { ok: true };
  },
  "POST reports": ({ db, me, b }) => {
    const kind = str(b.kind, 10);
    const { row } = target(db, kind, Number(b.target) || 0);
    if (!row || (kind === "message" ? row.to_id !== me.id : !visible(db, me, row)) || (kind === "photo" && photoFor(me, getUser(db, row.user_id)!) !== row.id)) fail(404, "신고할 내용을 찾지 못했어요.");
    if (!REPORT_REASONS.includes(b.reason as string)) fail(422, "신고하는 까닭을 골라 주세요.");
    insert(db, "reports", { user_id: me.id, kind, target: row!.id, reason: b.reason as string, created_at: Date.now() });
    return { ok: true };
  },

  "GET admin": ({ db, me }) => {
    admin(me);
    return {
      metrics: metrics(db),
      invites: real() ? invites(db) : null,
      ids: all<User>(db, "SELECT * FROM users WHERE id_state='pending' AND status='active' ORDER BY id_photo").map((u) => ({ id: u.id, author: card(db, u.id), photo: u.id_photo })),
      unanswered: all<Post>(db, "SELECT * FROM posts p WHERE NOT EXISTS (SELECT 1 FROM replies r WHERE r.post_id=p.id AND r.user_id<>p.user_id AND r.deleted_at IS NULL) ORDER BY created_at").filter((p) => visible(db, me, p)).map((p) => viewPost(db, me, p)),
      reports: all<{ id: number; kind: string; target: number; reason: string }>(db, "SELECT * FROM reports WHERE status='open' ORDER BY id").map((r) => {
        const { row } = target(db, r.kind, r.target);
        return { id: r.id, reason: r.reason, photo: r.kind === "photo" && row ? row.id : r.kind === "post" && row ? (row as unknown as Post).photo_id : null, text: !row || row.deleted_at ? "작성자가 지운 내용이에요." : (row.text ?? ""), voice: voice(db, row?.media_id ?? null), author: card(db, row?.user_id ?? 0) };
      }),
    };
  },
  // 확인하면 사진을 보관하고, 다시 찍어야 하면 바로 지운다.
  "PATCH admin/ids/:id": ({ db, me, id, b }) => {
    admin(me);
    const u = getUser(db, id);
    if (u?.id_state !== "pending") return fail(409, "이미 확인한 신분증이에요.");
    if (b.action !== "approve" && b.action !== "retry") fail(422, "확인이나 다시 찍기를 골라 주세요.");
    if (b.action === "retry") dropMedia(db, u.id_photo);
    run(db, "UPDATE users SET id_state=? WHERE id=?", b.action === "approve" ? "verified" : "retry", id);
    insert(db, "moderation_logs", { user_id: me.id, action: `id:${b.action}`, target: id, created_at: Date.now() });
    return { ok: true };
  },
  // 링크는 만들 때 한 번만 보여준다.
  "POST admin/invites": ({ db, me, b }) => {
    admin(me);
    if (!real()) fail(403, "실제 사용자를 받는 서버에서만 쓸 수 있어요.");
    const v = addInvite(db, str(b.label, 20) || fail(422, "누구에게 줄 링크인지 적어 주세요."));
    insert(db, "moderation_logs", { user_id: me.id, action: "invite:add", target: v.id, created_at: Date.now() });
    return v;
  },
  "PATCH admin/invites/:id": ({ db, me, id, b }) => {
    admin(me);
    if (b.action !== "renew" && b.action !== "stop") fail(422, "처리 방법을 골라 주세요.");
    if (one(db, "SELECT 1 FROM invites WHERE id=? AND role='admin'", id)) fail(403, "운영자 링크는 여기서 바꿀 수 없어요.");
    const out = b.action === "renew" ? renewInvite(db, id) : stopInvite(db, id) ? { id } : undefined;
    insert(db, "moderation_logs", { user_id: me.id, action: `invite:${b.action}`, target: id, created_at: Date.now() });
    return out ?? fail(404, "초대를 찾지 못했어요.");
  },
  "PATCH admin/reports/:id": ({ db, me, id, b }) => {
    admin(me);
    const r = one<{ kind: string; target: number; status: string }>(db, "SELECT * FROM reports WHERE id=?", id) ?? fail(404, "신고를 찾지 못했어요.");
    if (r.status !== "open") fail(409, "이미 처리한 신고예요.");
    if (b.action !== "hide" && b.action !== "dismiss") fail(422, "처리 방법을 골라 주세요.");
    if (b.action === "hide") {
      const { table } = target(db, r.kind, r.target);
      if (table === "media") dropMedia(db, r.target);
      else run(db, `UPDATE ${table} SET hidden=1 WHERE id=?`, r.target);
    }
    run(db, "UPDATE reports SET status=? WHERE id=?", b.action === "hide" ? "hidden" : "dismissed", id);
    insert(db, "moderation_logs", { user_id: me.id, action: `report:${b.action}`, target: id, created_at: Date.now() });
    return { ok: true };
  },
};

function unread(db: DB, me: User) {
  const replies = all<Content>(db, "SELECT r.* FROM replies r JOIN posts p ON p.id=r.post_id WHERE r.to_id=? AND r.read_at IS NULL AND p.deleted_at IS NULL AND p.hidden=0", me.id).filter((r) => visible(db, me, r)).length;
  const boxes = all<Conn>(db, "SELECT * FROM connections WHERE status='accepted' AND (a=? OR b=?)", me.id, me.id);
  const messages = boxes.flatMap((c) => lettersOf(db, me, c.id)).filter((m) => m.to_id === me.id && !m.read_at && visible(db, me, m)).length;
  const requests = all<Conn>(db, "SELECT * FROM connections WHERE status='pending' AND (a=? OR b=?) AND requester<>?", me.id, me.id, me.id).length;
  // 편지함 탭의 숫자에는 복지 소식 알리미의 새 소식도 센다.
  return { news: replies, letters: messages + welfare(db, me).filter((w) => w.unread).length, requests };
}

// 바깥 보관소(Supabase)를 쓰는 서버인지. 쓰지 않으면 보관 동의를 여쭙지 않는다.
// 실제 사용자를 받는 서버에서는 들어올 때 이미 동의를 받았고 모든 자료를 바깥에 둔다.
export const storing = () => !real() && !!(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);
export const session = (db: DB, me: User | undefined) => ({
  me: me ? view(me) : null,
  idOff: skipId(),
  storing: storing(),
  unread: me ? unread(db, me) : { news: 0, letters: 0, requests: 0 },
  users: all<User>(db, "SELECT * FROM users WHERE status='active' ORDER BY id").filter((u) => DEMO_USERS.includes(u.id) || u.id === me?.id).map((u) => ({ id: u.id, nick: u.nick })),
});

export function handle(db: DB, me: User | undefined, method: string, parts: string[], b: Body = {}) {
  const at = parts.findIndex((p) => /^\d+$/.test(p));
  const key = `${method} ${parts.map((p, i) => (i === at ? ":id" : p)).join("/")}`;
  const route = Object.hasOwn(routes, key) ? routes[key] : fail(404, "없는 주소예요.");
  // 가입하지 않은 손님은 메인 화면만 볼 수 있다. 사람과 만나는 기능은 모두 가입해야 한다.
  if (!me && !GUEST_ROUTES.includes(key)) return fail(401, "가입하시면 이웃과 만날 수 있어요.");
  if (me && OUTWARD.includes(key) && !(key === "PATCH connections/:id" && b.action !== "accept")) outward(me);
  // 한 요청의 변경은 모두 저장되거나 모두 취소된다.
  db.exec("BEGIN IMMEDIATE");
  try {
    // 손님(me 없음)은 GUEST_ROUTES에만 들어온다.
    const out = route({ db, me: me as User, id: at < 0 ? 0 : Number(parts[at]), b });
    db.exec("COMMIT");
    return out;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
