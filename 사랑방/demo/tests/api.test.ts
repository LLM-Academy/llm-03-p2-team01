import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { ApiError, getUser, handle, join, readableMedia } from "../lib/api.ts";
import { checkCare, kstTime, saveSteps } from "../lib/care.ts";
import { DAY, insert, openDb, run, type DB } from "../lib/db.ts";
import { metrics } from "../lib/metrics.ts";

let db: DB;
let n = 0;
beforeEach(() => {
  db = openDb(":memory:");
});
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const call = (uid: number, route: string, b: Record<string, unknown> = {}): any => {
  const [method, path] = route.split(" ");
  return handle(db, getUser(db, uid), method, path.split("/"), { key: `k${n++}`, ...b });
};
const status = (code: number, fn: () => unknown) => assert.throws(fn, (e) => e instanceof ApiError && e.status === code);
const media = (uid: number, purpose = "talk") => insert(db, "media", { user_id: uid, file: "none", mime: "audio/webm", ms: 1000, purpose, created_at: Date.now() });
const befriend = () => {
  call(1, "POST connections", { userId: 2, greeting: "반갑습니다", known: "new" });
  const id = call(2, "GET inbox").requests[0].id;
  return { id, accept: () => call(2, `PATCH connections/${id}`, { action: "accept" }) };
};

test("회원을 고르지 않으면 401", () => status(401, () => call(999, "GET home")));

test("같은 요청 키로 두 번 게시해도 글은 하나다", () => {
  const a = call(1, "POST posts", { promptId: 1, text: "동생 교복", key: "same" });
  const b = call(1, "POST posts", { promptId: 1, text: "동생 교복", key: "same" });
  assert.equal(a.id, b.id);
});

test("빈 글, 남의 음성, 이미 쓴 음성은 게시할 수 없다", () => {
  status(422, () => call(1, "POST posts", { promptId: 1, text: " " }));
  const m = media(2);
  status(403, () => call(1, "POST posts", { promptId: 1, mediaId: m }));
  call(2, "POST posts", { promptId: 1, mediaId: m });
  status(422, () => call(2, "POST posts", { promptId: 1, mediaId: m }));
});

test("남의 글은 지울 수 없고, 지운 글의 음성은 들을 수 없다", () => {
  const m = media(1);
  const { id } = call(1, "POST posts", { promptId: 1, mediaId: m });
  assert.equal(readableMedia(db, getUser(db, 2)!, m).id, m);
  status(403, () => call(2, `DELETE posts/${id}`));
  call(1, `DELETE posts/${id}`);
  status(404, () => readableMedia(db, getUser(db, 2)!, m));
  status(404, () => call(2, `GET posts/${id}`));
});

test("답장은 글쓴이의 새 소식이 되고 열면 읽음이 된다", () => {
  const { id } = call(1, "POST posts", { promptId: 1, text: "동생 교복을 샀어요" });
  const before = call(1, "GET home").unread.replies;
  call(2, `POST posts/${id}/replies`, { text: "동생이 좋아했겠네요" });
  assert.equal(call(1, "GET home").unread.replies, before + 1);
  call(1, `GET posts/${id}`);
  assert.equal(call(1, "GET home").unread.replies, before);
});

test("추천은 점수순이며 하루 세 명까지, 친구와 차단한 사람은 빠진다", () => {
  const picks = call(1, "GET friends").picks;
  assert.equal(picks[0].nick, "정호"); // 관심사 20 + 관계 30 + 시간 20 + 구 10
  assert.ok(picks.length <= 3);
  assert.ok(!call(2, "GET friends").picks.some((p: { id: number }) => p.id === 3));
  call(1, "POST blocks", { userId: 2 });
  assert.ok(!call(1, "GET friends").picks.some((p: { id: number }) => p.id === 2));
  assert.ok(!call(2, "GET friends").picks.some((p: { id: number }) => p.id === 1));
});

test("추천에 동의하지 않은 회원은 소개하지 않는다", () => {
  run(db, "UPDATE users SET recommend=0 WHERE id=2");
  assert.ok(!call(1, "GET friends").picks.some((p: { id: number }) => p.id === 2));
});

test("수락 전에는 개인 대화를 보낼 수 없고 수락 후에 가능하다", () => {
  const { id, accept } = befriend();
  status(403, () => call(1, `POST chats/${id}/messages`, { text: "안녕하세요" }));
  status(403, () => call(1, `PATCH connections/${id}`, { action: "accept" }));
  status(409, () => call(2, "POST connections", { userId: 1, greeting: "저도요" }));
  accept();
  call(1, `POST chats/${id}/messages`, { text: "안녕하세요" });
  assert.equal(call(2, `GET chats/${id}`).messages.length, 2);
  status(404, () => call(4, `GET chats/${id}`));
});

test("거절은 신청자에게 알리지 않고 30일간 다시 추천하지 않는다", () => {
  const { id } = befriend();
  const before = call(1, "GET friends").sent;
  call(2, `PATCH connections/${id}`, { action: "reject" });
  assert.deepEqual(call(1, "GET friends").sent, before);
  status(409, () => call(1, "POST connections", { userId: 2, greeting: "다시" }));
  run(db, "UPDATE connections SET updated_at=? WHERE id=?", Date.now() - 31 * DAY, id);
  call(1, "POST connections", { userId: 2, greeting: "다시" });
});

test("인사는 하루 세 번까지", () => {
  const extra = join(db, { nick: "새이웃", interests: ["노래"], recommend: true, agree: true, over65: true });
  for (const userId of [2, 3, 4]) call(1, "POST connections", { userId, greeting: "안녕하세요" });
  status(409, () => call(1, "POST connections", { userId: extra, greeting: "안녕하세요" }));
});

test("차단하면 글, 대화, 음성이 양쪽 모두에게 막힌다", () => {
  const { id, accept } = befriend();
  accept();
  const m = media(1);
  const post = call(1, "POST posts", { promptId: 1, mediaId: m });
  call(2, "POST blocks", { userId: 1 });
  status(403, () => call(1, `POST chats/${id}/messages`, { text: "여보세요" }));
  status(404, () => call(2, `GET posts/${post.id}`));
  status(403, () => readableMedia(db, getUser(db, 2)!, m));
  assert.ok(!call(1, "GET home").posts.some((p: { author: { id: number } }) => p.author.id === 2));
});

test("승인 전 작품은 남에게 보이지 않고, 운영자만 승인하며, 박수는 한 번이다", () => {
  const has = (uid: number) => call(uid, "GET festival").entries.some((e: { id: number }) => e.id === 3);
  assert.equal(has(1), false);
  status(404, () => call(1, "POST entries/3/clap", { on: true }));
  status(403, () => call(1, "PATCH admin/entries/3", { action: "approve" }));
  call(9, "PATCH admin/entries/3", { action: "approve" });
  assert.equal(has(1), true);
  call(1, "POST entries/3/clap", { on: true });
  assert.equal(call(1, "POST entries/3/clap", { on: true }).claps, 1);
  assert.equal(call(1, "POST entries/3/clap", { on: false }).claps, 0);
  call(1, "POST blocks", { userId: 3 });
  status(404, () => call(1, "POST entries/3/clap", { on: true }));
});

test("신고는 운영자가 처리하고 숨긴 글은 보이지 않는다", () => {
  call(1, "POST reports", { kind: "post", target: 7, reason: "말이 불쾌해요" });
  status(403, () => call(1, "GET admin"));
  const r = call(9, "GET admin").reports[0];
  call(9, `PATCH admin/reports/${r.id}`, { action: "hide" });
  status(404, () => call(3, "GET posts/7"));
});

test("운영자는 신고되지 않은 개인 대화의 음성을 들을 수 없다", () => {
  const { id, accept } = befriend();
  accept();
  const m = media(1);
  const msg = call(1, `POST chats/${id}/messages`, { mediaId: m });
  status(403, () => readableMedia(db, getUser(db, 9)!, m));
  call(2, "POST reports", { kind: "message", target: msg.id, reason: "말이 불쾌해요" });
  assert.equal(readableMedia(db, getUser(db, 9)!, m).id, m);
});

test("탈퇴하면 글과 음성이 지워지고 이웃에게 보이지 않는다", () => {
  const m = media(2);
  const p = call(2, "POST posts", { promptId: 1, mediaId: m });
  call(2, "DELETE me");
  status(404, () => call(1, `GET posts/${p.id}`));
  status(404, () => readableMedia(db, getUser(db, 1)!, m));
  status(401, () => call(2, "GET home"));
});

test("가입은 만 65세 이상, 별명, 관심사, 동의가 필요하다", () => {
  status(422, () => join(db, { nick: "새이웃", interests: ["노래"], agree: true }));
  status(422, () => join(db, { nick: "새이웃", interests: ["노래"], over65: true }));
  status(422, () => join(db, { nick: "새이웃", interests: [], agree: true, over65: true }));
  status(409, () => join(db, { nick: "영숙", interests: ["노래"], agree: true, over65: true }));
});

test("반복 교류율은 기획안 검산 예시와 같은 2/5다", () => {
  const m = metrics(db);
  assert.deepEqual(m.repeat, { num: 2, den: 5, unknown: 0 });
  assert.deepEqual(m.firstReply, { num: 2, den: 5 });
  run(db, "UPDATE connections SET known='unknown' WHERE id=1");
  assert.deepEqual(metrics(db).repeat, { num: 0, den: 5, unknown: 2 });
});

const TODAY = "2027-01-10";
const careOn = () => call(1, "POST care", { name: "큰딸", phone: "010-0000-0000", agree: true, told: true });
const alerts = () => db.prepare("SELECT status, message FROM care_alerts WHERE user_id=1").all() as { status: string; message: string | null }[];

test("안부 알림: 10보 이하이면 본인에게 먼저 묻고 2시간 답이 없을 때만 자녀에게 알린다", () => {
  careOn();
  saveSteps(db, 1, TODAY, 10);
  checkCare(db, 1, kstTime(TODAY, 19));
  assert.equal(alerts().length, 0);
  checkCare(db, 1, kstTime(TODAY, 20));
  assert.equal(alerts()[0].status, "asked");
  checkCare(db, 1, kstTime(TODAY, 21));
  assert.equal(alerts()[0].status, "asked");
  checkCare(db, 1, kstTime(TODAY, 22));
  assert.equal(alerts()[0].status, "sent");
  assert.match(alerts()[0].message!, /영숙님.*10보/);
});

test("안부 알림: 괜찮다고 답하면 자녀에게 알리지 않는다", () => {
  careOn();
  saveSteps(db, 1, TODAY, 0);
  checkCare(db, 1, kstTime(TODAY, 20));
  call(1, "POST care/ok");
  checkCare(db, 1, kstTime(TODAY, 23));
  assert.equal(alerts()[0].status, "ok");
});

test("안부 알림: 11보 이상, 기록 없음, 꺼 둔 경우에는 묻지 않는다", () => {
  saveSteps(db, 1, TODAY, 0);
  checkCare(db, 1, kstTime(TODAY, 20));
  careOn();
  saveSteps(db, 1, TODAY, 11);
  checkCare(db, 1, kstTime(TODAY, 20));
  checkCare(db, 1, kstTime("2027-01-11", 20));
  assert.equal(alerts().length, 0);
});

test("안부 알림: 자정을 넘겨도 보내고, 끄면 번호와 걸음 기록을 지운다", () => {
  careOn();
  saveSteps(db, 1, TODAY, 2);
  checkCare(db, 1, kstTime(TODAY, 23));
  checkCare(db, 1, kstTime(TODAY, 25));
  assert.equal(alerts()[0].status, "sent");
  call(1, "POST care", { on: false });
  assert.equal(call(1, "GET care").phone, "");
  assert.equal(alerts().length, 0);
});

test("안부 알림: 동의와 올바른 번호가 필요하다", () => {
  status(422, () => call(1, "POST care", { name: "큰딸", phone: "010-0000-0000", agree: true }));
  status(422, () => call(1, "POST care", { name: "큰딸", phone: "123", agree: true, told: true }));
});
