import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { addId, addSnap, ApiError, bookInput, bookLeft, keepBook, BOOK_LIMIT, restore, score, snapshot, getUser, handle, join, newsRead, readableMedia, session, setNewsRead, setPhoto, sortInput, talked, talkInput, TALK_LIMIT, tidyInput, voiceInput, VOICE_LIMIT } from "../lib/api.ts";
import { fixOf, nickAnswer, nickOf, over65Of, storeOf, wants } from "../lib/answer.ts";
import { regionOf } from "../lib/region.ts";
import { GUEST_LIMIT, THEMES as THEMES_ALL } from "../lib/options.ts";
import { checkBook, checkCare, kstTime, saveSteps } from "../lib/care.ts";
import { asks, fresh, helpFor, joined, mixHelp } from "../lib/buddy.ts";
import { draftOf } from "../lib/book.ts";
import { backSpots } from "../lib/idcard.ts";
import { choose } from "../lib/choose.ts";
import { pickDay, TOPICS, welfareNow } from "../lib/daily.ts";
import { DAY, insert, one, openDb, run, type DB } from "../lib/db.ts";
import { nextDelivery, TEST_END } from "../lib/letters.ts";
import { metrics } from "../lib/metrics.ts";
import { isFriend, isTag, sort } from "../lib/sort.ts";
import { usable } from "../lib/tidy.ts";
import { dueOf, pick, pickJobs, welfareFor } from "../lib/welfare.ts";
import { SHORT_TITLES, shortTitle } from "../lib/welfare-titles.ts";

let db: DB;
let n = 0;
beforeEach(() => {
  process.env.REQUIRE_ID = "1";
  process.env.LETTER_NOW = "1"; // 도착 시각은 아래의 도착 검사에서만 본다
  db = openDb(":memory:");
});
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const call = (uid: number, route: string, b: Record<string, unknown> = {}): any => {
  const [method, path] = route.split(" ");
  return handle(db, getUser(db, uid), method, path.split("/"), { key: `k${n++}`, ...b });
};
const status = (code: number, fn: () => unknown) => assert.throws(fn, (e) => e instanceof ApiError && e.status === code);
const media = (uid: number, purpose = "talk") => insert(db, "media", { user_id: uid, file: "none", mime: "audio/webm", ms: 1000, purpose, created_at: Date.now() });
const verify = (id: number) => run(db, "UPDATE users SET id_state='verified', consent_at=1 WHERE id=?", id);
const unreadReplies = () => call(1, "GET inbox").replies.filter((r: { unread: boolean }) => r.unread).length;
const befriend = () => {
  call(1, "POST connections", { userId: 2, greeting: "반갑습니다", known: "new" });
  const id = call(2, "GET friends").requests[0].id;
  return { id, accept: () => call(2, `PATCH connections/${id}`, { action: "accept" }) };
};

test("손님은 메인 화면만 보고, 사람과 만나는 기능은 가입해야 한다", () => {
  const home = call(999, "GET home");
  assert.equal(home.care, null); // 안부 알림 같은 개인 정보는 없다
  for (const r of ["GET welfare", "POST welfare/read", "GET meet", "GET friends", "GET mailbox", "GET memory", "GET inbox", "POST connections"]) status(401, () => call(999, r));
});

test("솜뭉치 톡톡 순위에는 한 판을 마친 점수가 저절로 올라가고, 최고 점수만 남고, 떠나면 사라진다", () => {
  const rank = (uid: number) => call(uid, "GET games/rank");
  const nicks = (uid: number) => rank(uid).top.map((r: { nick: string }) => r.nick);
  status(401, () => rank(999));
  assert.deepEqual(nicks(1), ["정호", "순자", "동수"]);
  assert.ok(rank(1).top.every((r: { sample: boolean }) => r.sample)); // 가상 점수임을 화면에 표시한다
  assert.equal(rank(1).mine, null);
  for (const score of [0, -5, 1.5, "900", 10_000_000, undefined]) status(422, () => call(1, "POST games/rank", { score }));
  assert.equal(call(1, "POST games/rank", { score: 1500 }).mine.place, 3);
  assert.equal(call(1, "POST games/rank", { score: 300 }).mine.score, 1500); // 낮은 점수로 바뀌지 않는다
  assert.equal(call(1, "POST games/rank", { score: 3000 }).mine.place, 1);
  call(1, "POST blocks", { userId: 2 });
  assert.ok(!nicks(1).includes("정호"));
  assert.ok(!nicks(2).includes("박금자"));
  // 이웃에게 별명이 보이므로 본인 확인을 마치지 않은 회원의 점수는 남기지 않는다
  run(db, "UPDATE users SET id_state=NULL WHERE id=3");
  const before = call(3, "POST games/rank", { score: 900 });
  assert.deepEqual([before.mine, before.ready], [null, false]);
  call(5, "DELETE me");
  assert.equal(one(db, "SELECT 1 FROM game_rank WHERE user_id=5"), undefined);
});

test("같은 요청 키로 두 번 게시해도 글은 하나다", () => {
  const a = call(1, "POST posts", { room: "free", text: "동생 교복", key: "same" });
  const b = call(1, "POST posts", { room: "free", text: "동생 교복", key: "same" });
  assert.equal(a.id, b.id);
});

test("빈 글, 남의 음성, 이미 쓴 음성은 게시할 수 없다", () => {
  status(422, () => call(1, "POST posts", { room: "free", text: " " }));
  const m = media(2);
  status(403, () => call(1, "POST posts", { room: "free", mediaId: m }));
  call(2, "POST posts", { room: "free", mediaId: m });
  status(422, () => call(2, "POST posts", { room: "free", mediaId: m }));
});

test("남의 글은 지울 수 없고, 지운 글의 음성은 들을 수 없다", () => {
  const m = media(1);
  const { id } = call(1, "POST posts", { room: "free", mediaId: m });
  assert.equal(readableMedia(db, getUser(db, 2)!, m).id, m);
  status(403, () => call(2, `DELETE posts/${id}`));
  call(1, `DELETE posts/${id}`);
  status(404, () => readableMedia(db, getUser(db, 2)!, m));
  status(404, () => call(2, `GET posts/${id}`));
});

test("답장은 글쓴이의 새 소식이 되고 열면 읽음이 된다", () => {
  const { id } = call(1, "POST posts", { room: "free", text: "동생 교복을 샀어요" });
  const before = unreadReplies();
  call(2, `POST posts/${id}/replies`, { text: "동생이 좋아했겠네요" });
  assert.equal(unreadReplies(), before + 1);
  call(1, `GET posts/${id}`);
  assert.equal(unreadReplies(), before);
});

test("댓글은 쓴 사람만 고치고, 지웠거나 숨긴 댓글은 고칠 수 없다", () => {
  const { id } = call(1, "POST posts", { room: "free", text: "동생 교복을 샀어요" });
  const { id: rid } = call(2, `POST posts/${id}/replies`, { text: "동생이 좋아했겠네요" });
  const edit = (who: number, text: unknown, reply = rid) => call(who, `PATCH replies/${reply}`, { text });
  const seen = () => call(1, `GET posts/${id}`).list[0];
  const { at } = seen();
  edit(2, " 동생이 참 좋아했겠네요 ");
  assert.deepEqual([seen().text, seen().at, seen().to.id], ["동생이 참 좋아했겠네요", at, 1]);
  status(403, () => edit(1, "남이 고친 글"));
  for (const bad of ["", "  ", "가".repeat(501), 1, undefined]) status(422, () => edit(2, bad));
  assert.equal(seen().text, "동생이 참 좋아했겠네요");
  const spoken = call(2, `POST posts/${id}/replies`, { mediaId: media(2) }).id;
  status(422, () => edit(2, "글로 바꾸기", spoken)); // 목소리로만 올린 댓글
  run(db, "UPDATE replies SET hidden=1 WHERE id=?", rid);
  status(404, () => edit(2, "숨긴 댓글"));
  run(db, "UPDATE replies SET hidden=0 WHERE id=?", rid);
  call(2, `DELETE replies/${rid}`);
  status(404, () => edit(2, "지운 댓글"));
});

test("이야기는 쓴 사람만 고치고, 올린 때와 댓글은 그대로 남는다", () => {
  const { id } = call(1, "POST posts", { room: "free", text: "동백꽃이 피었어요" });
  call(2, `POST posts/${id}/replies`, { text: "예쁘겠네요" });
  const edit = (who: number, text: unknown, post = id) => call(who, `PATCH posts/${post}`, { text });
  const seen = () => call(2, `GET posts/${id}`);
  const { at } = seen();
  edit(1, " 동백꽃이 활짝 피었어요 ");
  assert.deepEqual([seen().text, seen().at, seen().list.length], ["동백꽃이 활짝 피었어요", at, 1]);
  status(403, () => edit(2, "남이 고친 글"));
  for (const bad of ["", "  ", "가".repeat(501), 1, undefined]) status(422, () => edit(1, bad));
  assert.equal(seen().text, "동백꽃이 활짝 피었어요");
  status(422, () => edit(1, "글로 바꾸기", call(1, "POST posts", { room: "free", mediaId: media(1) }).id)); // 목소리로만 올린 이야기
  run(db, "UPDATE posts SET hidden=1 WHERE id=?", id);
  status(404, () => edit(1, "숨긴 이야기"));
  run(db, "UPDATE posts SET hidden=0 WHERE id=?", id);
  call(1, `DELETE posts/${id}`);
  status(404, () => edit(1, "지운 이야기"));
});

test("추천은 점수순이며 하루 세 명까지, 친구와 차단한 사람은 빠진다", () => {
  const picks = call(1, "GET friends").picks;
  assert.equal(picks[0].nick, "정호"); // 관심사 20 + 구 20 + 만나고 싶은 친구 10
  assert.deepEqual(picks[0].same, ["시장 나들이", "부산진구", "말벗"]);
  assert.equal(picks.length, 3);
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

test("수락 전에는 편지를 보낼 수 없고 수락 후에 가능하다", () => {
  const { id, accept } = befriend();
  status(403, () => call(1, `POST mailbox/${id}/letters`, { text: "안녕하세요" }));
  status(403, () => call(1, `PATCH connections/${id}`, { action: "accept" }));
  status(409, () => call(2, "POST connections", { userId: 1, greeting: "저도요" }));
  accept();
  call(1, `POST mailbox/${id}/letters`, { text: "안녕하세요" });
  // 편지함 목록과 숫자는 받은 사람에게만 뜨고, 편지를 열어야 사라진다
  const box = (uid: number) => call(uid, "GET mailbox").boxes.find((c: { id: number }) => c.id === id);
  const { letters } = call(2, `GET mailbox/${id}`);
  assert.equal(letters.length, 2);
  call(2, "POST welfare/read"); // 편지만 센다
  assert.deepEqual([box(2).unread, session(db, getUser(db, 2)).unread.letters, box(1).unread, box(4)], [1, 1, 0, undefined]);
  call(2, `POST letters/${letters[0].id}/open`);
  assert.deepEqual([box(2).unread, box(2).last], [0, "안녕하세요"]);
  assert.deepEqual([box(2).reply, box(1).reply], [true, false]); // 읽고 답장하지 않은 사람에게만 답장하기를 보여준다
  status(404, () => call(4, `GET mailbox/${id}`));
});

test("편지는 글로만, 500자까지 보내고 같은 요청은 한 통만 간다", () => {
  const { id, accept } = befriend();
  accept();
  const send = (b: Record<string, unknown>) => call(1, `POST mailbox/${id}/letters`, b);
  status(422, () => send({ text: " " }));
  status(422, () => send({ text: "가".repeat(501) }));
  status(422, () => send({ text: "안녕하세요", mediaId: media(1) }));
  assert.equal(send({ text: "안녕하세요", key: "one" }).id, send({ text: "안녕하세요", key: "one" }).id);
  assert.equal(call(1, `GET mailbox/${id}`).letters.length, 2);
});

test("답장은 한 번만 보내고, 친구의 편지가 와야 또 보낼 수 있다", () => {
  const { id, accept } = befriend();
  accept();
  const send = (uid: number, key: string) => call(uid, `POST mailbox/${id}/letters`, { text: "편지", key });
  const wait = (uid: number) => call(uid, `GET mailbox/${id}`).wait;
  assert.deepEqual([wait(1), wait(2)], [false, false]); // 첫 인사는 세지 않는다
  const first = send(1, "a");
  status(409, () => send(1, "b"));
  assert.deepEqual([send(1, "a").id, wait(1), wait(2)], [first.id, true, false]);
  call(1, `DELETE letters/${first.id}`);
  assert.equal(wait(1), false); // 지우면 다시 쓸 수 있고, 다시 보내면 또 기다린다
  send(1, "c");
  status(409, () => send(1, "c2"));
  send(2, "d");
  send(1, "e");
  status(409, () => send(1, "f"));
  run(db, "UPDATE messages SET created_at=created_at-? WHERE connection_id=?", 86_400_000, id);
  status(409, () => send(1, "g")); // 다음 날이 되어도 답장이 오기 전에는 보낼 수 없다
  assert.equal(wait(1), true);
  send(2, "h");
  send(1, "i");
});

test("열지 않은 편지는 내용을 숨기고, 받은 사람이 열 때만 읽은 것이 된다", () => {
  const { id, accept } = befriend();
  accept();
  const l = call(1, `POST mailbox/${id}/letters`, { text: "비밀 이야기" });
  const top = (uid: number) => call(uid, `GET mailbox/${id}`).letters[0];
  const fresh = () => session(db, getUser(db, 2)).unread.letters;
  const before = fresh();
  assert.deepEqual([top(2).sealed, top(2).text], [true, null]);
  assert.ok(!JSON.stringify(call(2, "GET mailbox")).includes("비밀 이야기"));
  assert.equal(fresh(), before); // 편지함만 봐서는 읽은 것이 아니다
  status(404, () => call(1, `POST letters/${l.id}/open`));
  status(404, () => call(4, `POST letters/${l.id}/open`));
  call(2, `POST letters/${l.id}/open`);
  assert.deepEqual([top(2).sealed, top(2).text], [false, "비밀 이야기"]);
  assert.equal(fresh(), before - 1);
  // 읽은 시각은 알리지 않고, 읽으면 지울 수 없다.
  assert.equal(top(1).erasable, false);
  assert.deepEqual(Object.keys(top(1)).sort(), ["arrives", "at", "erasable", "id", "mine", "sealed", "text", "voice"]);
  assert.equal(top(1).sealed, false);
});

test("편지는 쓴 사람만 지울 수 있고, 지우면 양쪽 편지함에서 사라진다", () => {
  const { id, accept } = befriend();
  accept();
  const l = call(1, `POST mailbox/${id}/letters`, { text: "잘못 보낸 편지" });
  status(403, () => call(2, `DELETE letters/${l.id}`));
  call(1, `DELETE letters/${l.id}`);
  for (const uid of [1, 2]) assert.equal(call(uid, `GET mailbox/${id}`).letters.length, 1);
  status(404, () => call(2, `POST letters/${l.id}/open`));
});

test("상대의 답장이 왔거나 지난 대화의 편지는 지울 수 없다", () => {
  const { id, accept } = befriend();
  accept();
  const send = (uid: number, text: string) => call(uid, `POST mailbox/${id}/letters`, { text, key: text }).id as number;
  const erasable = (uid: number) => call(uid, `GET mailbox/${id}`).letters.filter((l: { erasable: boolean }) => l.erasable).map((l: { id: number }) => l.id);
  const one = send(1, "첫 편지");
  assert.deepEqual([erasable(1), erasable(2)], [[one], []]);
  const reply = send(2, "답장");
  assert.deepEqual([erasable(1), erasable(2)], [[], [reply]]);
  status(409, () => call(1, `DELETE letters/${one}`));
  call(2, `DELETE letters/${reply}`); // 상대가 답장을 지워도 다시 풀리지 않는다
  assert.deepEqual(erasable(1), []);
  status(409, () => call(1, `DELETE letters/${one}`));
  // 답장이 없으면 다음 날에도 새 편지는 못 보내지만 앞의 편지는 지울 수 있다
  const two = send(1, "둘째 편지");
  run(db, "UPDATE messages SET created_at=created_at-? WHERE connection_id=?", 86_400_000, id);
  assert.deepEqual(erasable(1), [two]);
  status(409, () => send(1, "셋째 편지"));
  call(1, `DELETE letters/${two}`);
  assert.deepEqual(erasable(1), []);
});

test("보낸 편지는 읽기 전까지만 지울 수 있고, 상대가 읽기만 해서는 편지가 오는 중이 아니다", () => {
  const { id, accept } = befriend();
  accept();
  const box = (uid: number) => call(uid, `GET mailbox/${id}`);
  const l = call(1, `POST mailbox/${id}/letters`, { text: "편지", key: "s1" }).id;
  const state = () => { return [box(1).letters.find((x: { id: number }) => x.id === l).erasable, box(1).coming]; };
  assert.deepEqual(state(), [true, false]);
  call(2, `POST letters/${l}/open`);
  assert.deepEqual(state(), [false, false]);
  status(409, () => call(1, `DELETE letters/${l}`));
  call(2, `POST mailbox/${id}/letters`, { text: "답장", key: "s2" });
  assert.deepEqual(state(), [false, false]);
});

test("서비스 테스트 동안에는 1월 9일까지 보낸 편지가 5초 뒤에 도착한다", () => {
  assert.equal(nextDelivery(TEST_END - 1), TEST_END + 4999);
  assert.equal(nextDelivery(TEST_END), TEST_END + 6 * 3_600_000);
});

test("편지는 하루 세 번, 아침 6시와 오후 12시와 오후 6시에 도착한다", (t) => {
  const kst = (s: string) => Date.parse(`2027-01-${s}:00+09:00`);
  for (const [sent, got] of [["28T00:30", "28T06:00"], ["28T05:59", "28T06:00"], ["28T06:00", "28T12:00"], ["28T11:59", "28T12:00"], ["28T12:00", "28T18:00"], ["28T18:00", "29T06:00"], ["28T23:50", "29T06:00"]]) assert.equal(nextDelivery(kst(sent)), kst(got), sent);

  const { id, accept } = befriend();
  t.mock.timers.enable({ apis: ["Date"], now: nextDelivery(Math.max(Date.now(), TEST_END)) + 1000 });
  accept();
  delete process.env.LETTER_NOW;
  const go = (at: number) => t.mock.timers.setTime(at);
  const box = (uid: number) => call(uid, `GET mailbox/${id}`);
  const texts = (uid: number) => box(uid).letters.map((l: { text: string | null }) => l.text);
  const count = (uid: number) => session(db, getUser(db, uid)).unread.letters;
  // 날이 바뀌지 않게 다음 날 아침 9시부터 본다
  const nine = Date.parse(`${new Date(Date.now() + 9 * 3_600_000 + DAY).toISOString().slice(0, 10)}T09:00:00+09:00`), noon = nine + 3 * 3_600_000;
  go(nine);
  const before = count(2);
  const a = call(1, `POST mailbox/${id}/letters`, { text: "아침 편지" }).id;
  // 도착 전: 보낸 사람은 도착할 때를 보고 지울 수 있고, 받는 사람은 대화창에서 오는 중이라는 것만 안다
  assert.deepEqual([box(1).letters[0].arrives, box(1).letters[0].erasable, box(1).wait], [noon, true, true]);
  assert.deepEqual([texts(2), count(2), box(2).wait], [["반갑습니다"], before, false]);
  assert.equal(call(2, "GET mailbox").boxes.find((c: { id: number }) => c.id === id).unread, 0);
  status(404, () => call(2, `POST letters/${a}/open`));
  assert.deepEqual([box(1).coming, box(2).coming], [false, true]);
  assert.ok(!JSON.stringify([box(2), call(2, "GET mailbox")]).includes("아침 편지"));
  // 같은 때에 서로 보낸 편지는 함께 도착하고, 도착한 뒤에 답장할 수 있다. 도착 전에는 내 편지를 지우는 데 영향을 주지 않는다
  go(nine - 1000 * 60);
  const c = call(2, `POST mailbox/${id}/letters`, { text: "엇갈린 편지" }).id;
  go(noon - 1);
  assert.deepEqual([box(1).letters.length, box(1).letters[0].erasable, box(1).wait], [2, true, true]);
  go(noon);
  assert.deepEqual([box(1).letters.map((l: { id: number }) => l.id).slice(0, 2), box(1).letters[0].at, box(1).wait], [[c, a], noon, false]);
  assert.deepEqual([box(1).coming, box(2).coming], [false, false]); // 도착하면 사라진다
  assert.deepEqual([box(1).letters[1].arrives, box(1).letters[1].erasable, count(2)], [null, false, before + 1]);
  // 대화방을 나갈 때 오고 있던 편지는 도착하면 보인다
  call(2, `POST letters/${a}/open`);
  const late = call(1, `POST mailbox/${id}/letters`, { text: "오후 편지" }).id;
  call(2, `POST mailbox/${id}/leave`);
  assert.deepEqual(texts(2), []);
  go(noon + 6 * 3_600_000);
  assert.deepEqual(box(2).letters.map((l: { id: number }) => l.id), [late]);
  // 도착 전에 지운 편지는 배달하지 않는다
  go(noon + 7 * 3_600_000);
  const gone = call(2, `POST mailbox/${id}/letters`, { text: "잘못 쓴 편지" }).id;
  assert.equal(box(1).coming, true);
  call(2, `DELETE letters/${gone}`);
  assert.equal(box(1).coming, false); // 지우면 오는 중도 사라진다
  go(noon + DAY);
  assert.ok(!box(1).letters.some((l: { id: number }) => l.id === gone));
});

test("LETTER_DELAY를 정하면 그 초만큼 뒤에 도착하고, 도착해야 답장이 온 것이다", (t) => {
  const { id, accept } = befriend();
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() + 1000 });
  accept();
  delete process.env.LETTER_NOW;
  process.env.LETTER_DELAY = "15";
  t.after(() => { delete process.env.LETTER_DELAY; });
  const box = (uid: number) => call(uid, `GET mailbox/${id}`);
  const send = (uid: number, key: string) => call(uid, `POST mailbox/${id}/letters`, { text: key, key }).id as number;
  const from = Date.now(), go = (s: number) => t.mock.timers.setTime(from + s * 1000);
  send(1, "첫 편지");
  go(14.9);
  assert.deepEqual([box(2).coming, box(2).letters.length, box(1).wait], [true, 1, true]);
  go(15);
  assert.deepEqual([box(2).coming, box(2).letters.length], [false, 2]);
  // 도착하기 전에 지운 답장은 온 것이 아니다
  const gone = send(2, "지울 답장");
  go(20);
  call(2, `DELETE letters/${gone}`);
  go(40);
  assert.equal(box(1).wait, true);
  status(409, () => send(1, "둘째 편지"));
  send(2, "답장");
  go(54);
  status(409, () => send(1, "둘째 편지"));
  go(55);
  assert.equal(box(1).wait, false);
  send(1, "둘째 편지");
});

test("대화방을 나가면 나간 사람의 편지함에서만 사라지고 친구는 그대로다", () => {
  const { id, accept } = befriend();
  accept();
  const has = (uid: number) => call(uid, "GET mailbox").boxes.some((b: { id: number }) => b.id === id);
  const letters = (uid: number) => call(uid, `GET mailbox/${id}`).letters.length;
  const unread = (uid: number) => session(db, getUser(db, uid)).unread.letters;
  const before = unread(2);
  const l = call(1, `POST mailbox/${id}/letters`, { text: "열지 않은 편지" });
  assert.equal(unread(2), before + 1);
  status(404, () => call(3, `POST mailbox/${id}/leave`));
  call(2, `POST mailbox/${id}/leave`);
  assert.deepEqual([has(1), has(2), letters(1), letters(2), unread(2)], [true, false, 2, 0, before]);
  status(404, () => call(2, `POST letters/${l.id}/open`));
  for (const uid of [1, 2]) assert.ok(call(uid, "GET friends").friends.some((f: { id: number }) => f.id === id));
  // 새 편지가 오가면 새 편지만 담긴 대화방이 다시 나온다
  call(2, `POST mailbox/${id}/letters`, { text: "다시 써요" });
  assert.deepEqual([has(2), letters(1), letters(2)], [true, 3, 1]);
  // 친구를 끊으면 양쪽 모두에게서 사라진다
  call(2, `PATCH connections/${id}`, { action: "remove" });
  assert.deepEqual([has(1), has(2)], [false, false]);
  status(403, () => call(1, `GET mailbox/${id}`));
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

test("인사말 없이 요청하면 수락해도 첫 편지가 없고, 바로 편지를 쓸 수 있다", () => {
  call(1, "POST connections", { userId: 2 });
  const [r] = call(2, "GET friends").requests;
  assert.equal(r.greeting, "");
  call(2, `PATCH connections/${r.id}`, { action: "accept" });
  assert.equal(one(db, "SELECT 1 FROM messages WHERE connection_id=?", r.id), undefined);
  for (const id of [1, 2]) {
    assert.ok(call(id, "GET mailbox").boxes.some((x: { id: number }) => x.id === r.id));
    call(id, `GET mailbox/${r.id}`);
  }
});

test("인사는 하루 세 번까지", () => {
  const extra = join(db, { nick: "새이웃", interests: ["노래"], recommend: true, over65: true });
  verify(extra);
  for (const userId of [2, 4, 5]) call(1, "POST connections", { userId, greeting: "안녕하세요" });
  status(409, () => call(1, "POST connections", { userId: extra, greeting: "안녕하세요" }));
});

test("차단하면 글, 편지, 음성이 양쪽 모두에게 막힌다", () => {
  const { id, accept } = befriend();
  accept();
  const m = media(1);
  const post = call(1, "POST posts", { room: "free", mediaId: m });
  const l = call(1, `POST mailbox/${id}/letters`, { text: "안녕하세요" });
  call(2, "POST blocks", { userId: 1 });
  status(403, () => call(1, `POST mailbox/${id}/letters`, { text: "여보세요" }));
  status(404, () => call(2, `POST letters/${l.id}/open`));
  status(404, () => call(2, `GET posts/${post.id}`));
  status(403, () => readableMedia(db, getUser(db, 2)!, m));
  assert.ok(!call(1, "GET memory").posts.some((p: { author: { id: number } }) => p.author.id === 2));
});

test("신고는 운영자가 처리하고 숨긴 글은 보이지 않는다", () => {
  call(1, "POST reports", { kind: "post", target: 13, reason: "말이 불쾌해요" });
  status(403, () => call(1, "GET admin"));
  const r = call(9, "GET admin").reports[0];
  call(9, `PATCH admin/reports/${r.id}`, { action: "hide" });
  status(404, () => call(3, "GET posts/13"));
});

test("운영자는 신고되지 않은 예전 대화의 음성을 들을 수 없다", () => {
  const { id, accept } = befriend();
  accept();
  const m = media(1);
  // 편지로 바뀌기 전에 남긴 음성 대화
  const msg = { id: insert(db, "messages", { connection_id: id, user_id: 1, to_id: 2, media_id: m, created_at: Date.now() }) };
  status(403, () => readableMedia(db, getUser(db, 9)!, m));
  call(2, "POST reports", { kind: "message", target: msg.id, reason: "말이 불쾌해요" });
  assert.equal(readableMedia(db, getUser(db, 9)!, m).id, m);
});

test("탈퇴하면 글과 음성이 지워지고 이웃에게 보이지 않는다", () => {
  const m = media(2);
  const p = call(2, "POST posts", { room: "free", mediaId: m });
  call(2, "DELETE me");
  status(404, () => call(1, `GET posts/${p.id}`));
  status(404, () => readableMedia(db, getUser(db, 1)!, m));
  status(401, () => call(2, "GET friends"));
});

test("가입은 만 65세 이상, 별명, 관심사가 필요하고 동의는 묻지 않는다", () => {
  status(422, () => join(db, { nick: "새이웃", interests: ["노래"] }));
  status(422, () => join(db, { nick: "새이웃", interests: [], over65: true }));
  // 같은 별명에는 번호를 붙이고, 번호까지 열 글자를 넘지 않는다
  const named = (nick: string) => getUser(db, join(db, { nick, interests: ["노래"], over65: true }))!.nick;
  assert.deepEqual([named("박금자"), named("박금자"), named("박금자2")], ["박금자2", "박금자3", "박금자22"]);
  assert.deepEqual([named("가나다라마바사아자차"), named("가나다라마바사아자차")], ["가나다라마바사아자차", "가나다라마바사아자2"]);
});

test("반복 교류율은 기획안 검산 예시와 같은 2/5다", () => {
  const m = metrics(db);
  assert.deepEqual(m.repeat, { num: 2, den: 5, unknown: 0 });
  assert.deepEqual(m.firstReply, { num: 0, den: 0 }); // 남은 예시 글은 모두 이틀이 안 되어 아직 셀 글이 없다
  run(db, "UPDATE connections SET known='unknown' WHERE id=1");
  assert.deepEqual(metrics(db).repeat, { num: 0, den: 5, unknown: 2 });
});

const TODAY = "2035-01-10";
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
  assert.match(alerts()[0].message!, /박금자님.*10보/);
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
  checkCare(db, 1, kstTime("2035-01-11", 20));
  assert.equal(alerts().length, 0);
});

test("안부 알림: 자정을 넘겨도 보내고, 끄면 자녀 번호와 알림을 지운다", () => {
  careOn();
  saveSteps(db, 1, TODAY, 2);
  checkCare(db, 1, kstTime(TODAY, 23));
  checkCare(db, 1, kstTime(TODAY, 25));
  assert.equal(alerts()[0].status, "sent");
  call(1, "POST care", { on: false });
  assert.equal(call(1, "GET care").phone, "");
  assert.equal(alerts().length, 0);
});

test("인생 이야기는 따로 동의했을 때만 일주일마다 자녀에게 보낸다", () => {
  const book = () => (call(1, "GET care") as { book: { on: boolean; message: string | null } }).book;
  status(409, () => call(1, "POST care/book", { on: true })); // 자녀 연락처가 먼저 있어야 한다
  careOn();
  const text = one<{ text: string }>(db, "SELECT text FROM book WHERE user_id=1")!.text;
  checkBook(db, 1, Date.now() + 30 * DAY);
  assert.deepEqual([book().on, book().message], [false, null]); // 안부 알림에만 동의하면 보내지 않는다
  call(1, "POST care/book", { on: true });
  const start = Date.now();
  checkBook(db, 1, start + 5 * DAY);
  assert.equal(book().message, null);
  checkBook(db, 1, start + 8 * DAY);
  assert.ok(book().message!.startsWith("[또봄] 박금자님이") && book().message!.endsWith(text));
  assert.equal((call(1, "GET book") as { to: string }).to, "큰딸");
  assert.ok(!JSON.stringify(call(1, "GET home")).includes(text));
  // 달라진 글이 없으면 다시 만들지 않고, 새로 적히면 보낸다
  run(db, "UPDATE users SET nick='금자' WHERE id=1");
  checkBook(db, 1, start + 15 * DAY);
  assert.ok(book().message!.startsWith("[또봄] 박금자님이"));
  run(db, "UPDATE book SET text='새 글이에요.' WHERE user_id=1");
  checkBook(db, 1, start + 22 * DAY);
  assert.ok(book().message!.endsWith("새 글이에요."));
  // 글을 지우면 만들어 둔 문자도 지우고, 그만두면 보내지 않는다
  call(1, "DELETE book");
  assert.equal(book().message, null);
  call(1, "POST care/book", { on: false });
  assert.deepEqual([book().on, (call(1, "GET care") as { on: boolean }).on], [false, true]);
  call(1, "POST care", { on: false });
  call(1, "POST care", { name: "큰딸", phone: "010-0000-0000", agree: true, told: true, book: true }); // 처음 켤 때 함께 고를 수 있다
  assert.equal(book().on, true);
});

test("안부 알림: 동의와 올바른 번호가 필요하다", () => {
  status(422, () => call(1, "POST care", { name: "큰딸", phone: "010-0000-0000", agree: true }));
  status(422, () => call(1, "POST care", { name: "큰딸", phone: "123", agree: true, told: true }));
});

test("고를 수 있는 계정은 박금자뿐이고, 친구 요청으로 시작한다", () => {
  assert.deepEqual(session(db, getUser(db, 1)).users.map((u) => u.nick), ["박금자"]);
  assert.equal(unreadReplies(), 0); // 예시 고민 글에 달렸던 답장은 고민방과 함께 지웠다
  const [r] = call(1, "GET friends").requests;
  call(1, `PATCH connections/${r.id}`, { action: "accept" });
  assert.equal(call(1, `GET mailbox/${r.id}`).letters.length, 1);
});

test("내 소식에 본인의 걸음 수가 보이고, 안부 알림을 꺼도 남으며, 기록이 없으면 0과 구분한다", () => {
  assert.deepEqual(call(1, "GET inbox").steps, { today: 2140, yesterday: 1820 });
  careOn();
  call(1, "POST care", { on: false });
  assert.equal(call(1, "GET inbox").steps.today, 2140);
  assert.deepEqual(call(2, "GET inbox").steps, { today: null, yesterday: null });
  assert.equal(call(9, "GET inbox").steps, null);
});

test("고민방은 없어서 글은 취미 이야기방이나 그때 그 부산에만 올린다", () => {
  status(422, () => call(1, "POST posts", { text: "잠이 잘 안 와요" }));
  status(422, () => call(1, "POST posts", { promptId: 1, text: "예전 오늘의 고민" }));
  status(422, () => call(1, "POST posts", { promptId: 999, text: "없는 주제" }));
  status(422, () => call(1, "POST posts", { room: "free", promptId: 101, text: "두 곳에 올리기" }));
  for (const route of ["GET posts", "GET today", "POST me/comment", "POST admin/prompts"]) status(404, () => call(route.includes("admin") ? 9 : 1, route));
  // 예시 고민 글(1~11번)은 지웠다
  for (const id of [1, 6, 9, 11]) status(404, () => call(1, `GET posts/${id}`));
});

test("말로 쓰기 동의는 따로 저장하고 거둘 수 있다", () => {
  const speech = () => session(db, getUser(db, 1)).me!.speech;
  assert.equal(speech(), false);
  call(1, "POST me/speech", { on: true });
  assert.equal(speech(), true);
  call(1, "POST me/speech", { on: false });
  assert.equal(speech(), false);
});

test("친구 요청 수는 새 소식과 따로 세고, 요청은 친구 탭에만 나온다", () => {
  call(1, "POST welfare/read"); // 편지만 센다
  assert.deepEqual(session(db, getUser(db, 1)).unread, { news: 0, letters: 1, requests: 1 });
  assert.equal(call(1, "GET friends").requests[0].user.nick, "말순");
  assert.equal("requests" in call(1, "GET inbox"), false);
});

test("글을 보고 글쓴이에게 친구 요청을 보낼 수 있고, 관계에 따라 상태가 바뀐다", () => {
  run(db, "UPDATE users SET recommend=0 WHERE id=4"); // 이웃 소개를 꺼도 글을 보고 보내는 요청은 받는다
  const postBy = (author: number) => call(1, "GET memory").posts.find((p: { author: { id: number } }) => p.author.id === author).id;
  const [dongsu, malsun] = [postBy(4), postBy(3)];
  const state = (uid: number) => call(uid, `GET posts/${dongsu}`).tie.state;
  assert.equal(state(1), "none");
  assert.equal(state(4), "off");
  assert.equal(state(9), "off");
  assert.equal(call(1, `GET posts/${malsun}`).tie.state, "received");
  call(1, "POST connections", { userId: 4, greeting: "저도 낮이 길어요" });
  assert.equal(state(1), "sent");
  const { id } = call(4, "GET friends").requests[0];
  call(4, `PATCH connections/${id}`, { action: "reject" });
  assert.equal(state(1), "sent"); // 거절한 사실은 드러나지 않는다
  run(db, "UPDATE connections SET status='accepted' WHERE id=?", id);
  assert.deepEqual(call(1, `GET posts/${dongsu}`).tie, { state: "friend", box: id });
});

test("오늘의 이야깃거리는 열네 날 동안 겹치지 않고, 답한 글은 그 주제의 갈래에 모인다", () => {
  const day = 86_400_000, days = Array.from({ length: 14 }, (_, i) => pickDay(TOPICS, i * day).id);
  assert.equal(new Set(days).size, 14);
  assert.equal(pickDay(TOPICS, 14 * day).id, days[0]);
  assert.ok(TOPICS.some((t) => t.id === call(1, "GET memory").topic.id));
  for (const t of TOPICS) {
    const { id } = call(1, "POST posts", { promptId: t.id, text: `${t.topic} 이야기` });
    const p = call(2, "GET memory").posts.find((x: { id: number }) => x.id === id);
    assert.deepEqual([p.room, p.prompt], [t.room, t.topic]);
    assert.equal(call(2, `GET posts/${id}`).question, t.text);
  }
});

test("그때 그 부산에 답한 이야기는 취미 이야기방의 옛날 쪽에 모인다", () => {
  const { id } = call(1, "POST posts", { promptId: 101, text: "저도 봤어요" });
  assert.equal(call(2, "GET memory").posts.find((p: { id: number }) => p.id === id).room, "old");
});

test("하루 하나씩 한국 날짜로 바뀌고, 기간이 끝난 복지 소식은 빠진다", () => {
  const midnight = Date.parse("2027-01-10T00:00:00+09:00");
  assert.notEqual(pickDay([1, 2, 3], midnight - 1), pickDay([1, 2, 3], midnight));
  assert.equal(pickDay([1, 2, 3], midnight), pickDay([1, 2, 3], midnight + DAY - 1));
  const ids = (d: string) => welfareNow(Date.parse(d)).map((w) => w.id);
  assert.ok(ids("2027-04-30T12:00:00+09:00").includes("flu"));
  assert.ok(!ids("2027-05-01T00:00:00+09:00").includes("flu"));
});

test("복지 소식 알리미의 새 소식은 편지함 숫자에 세고, 대화방을 열면 본인만 읽은 것이 된다", () => {
  const letters = (uid: number) => session(db, getUser(db, uid)).unread.letters;
  const sent = welfareNow(Date.now());
  const [one1, two] = [letters(1), letters(2)];
  assert.deepEqual([call(1, "GET mailbox").welfare.unread, call(1, "GET mailbox").welfare.last], [sent.length, sent.at(-1)!.title]);
  assert.ok(call(1, "GET welfare").items.every((w: { unread: boolean; url: string }) => w.unread && w.url.startsWith("https://")));
  assert.ok(call(1, "GET welfare").items.every((w: { job: boolean }) => w.job === false)); // 직접 적은 소식은 복지 탭에 있다
  call(1, "POST welfare/read", { job: true }); // 일자리 탭을 열어도 복지 소식은 새 소식으로 남는다
  assert.equal(call(1, "GET mailbox").welfare.unread, sent.length);
  call(1, "POST welfare/read", { job: false });
  call(1, "POST welfare/read"); // 두 번 열어도 괜찮다
  // 읽은 소식을 브라우저에 적어 두면 다른 서버에서도 읽은 것으로 보이고, 적힌 것이 없으면 모두 새 소식이다
  const read = newsRead(db, 1);
  assert.deepEqual([...read].sort(), sent.map((w) => w.id).sort());
  setNewsRead(db, 1, []);
  assert.equal(call(1, "GET mailbox").welfare.unread, sent.length);
  setNewsRead(db, 1, [...read, "이상한 값", "x".repeat(99)]);
  assert.deepEqual([newsRead(db, 1).length, call(1, "GET mailbox").welfare.unread], [read.length, 0]);
  assert.deepEqual([call(1, "GET mailbox").welfare.unread, letters(1), letters(2)], [0, one1 - sent.length, two]);
  status(404, () => call(1, "POST welfare", { text: "안녕하세요" })); // 답장은 보낼 수 없다
  assert.deepEqual(welfareNow(Date.parse("2026-12-24T08:59:59+09:00")), []); // 보낼 때가 되기 전에는 없다
});

test("복지 소식의 제목은 내용을 한 문장으로 요약한다", () => {
  assert.equal(shortTitle("gov24-SSE000000170", "기초연금"), "소득 하위 70%면 기초연금을 드려요");
  assert.equal(shortTitle("gov24-SSE000000170", "기초연금 개편"), "기초연금 개편"); // 정부24의 제목이 바뀌면 요약한 제목을 쓰지 않는다
  assert.equal(shortTitle("gov24-new", "새 혜택 (시범사업)"), "새 혜택");
  assert.equal(shortTitle("gov24-new", "부산에 사는 어르신을 위한 겨울철 난방비 지원 사업"), "부산에 사는 어르신을 위한 겨울철…");
  assert.ok(SHORT_TITLES.every((t) => t.length <= 26 && t.endsWith("요")));
});

test("정부24 혜택은 어르신 것만 골라 사는 곳에 맞게 하루 하나씩 보낸다", () => {
  const row = (id: string, org: string, more = {}) => ({ 서비스ID: id, 서비스명: `혜택 ${id}`, 서비스목적요약: "○ 어르신을 도와 드려요.", 소관기관명: org, 소관기관유형: org === "보건복지부" ? "중앙행정기관" : "시군구", 상세조회URL: "https://plus.gov.kr/x", 사용자구분: "개인", 서비스분야: "보건·의료", 전화문의: "보건소||복지과/051-000-0000", 수정일시: "20261201000000", ...more });
  const rows = [row("n", "보건복지부"), row("b", "부산광역시"), row("h", "부산광역시 해운대구"), row("j", "부산광역시 중구"), row("seoul", "서울특별시 중구"), row("young", "보건복지부"), row("sixty", "보건복지부"), row("vet", "보건복지부", { 서비스명: "참전유공자 수당" }), row("metro", "부산교통공사", { 서비스목적요약: "만 65세 이상 노인, 국가유공자 등에게 요금 면제", 수정일시: "20251101000000" }), row("bad", "보건복지부", { 상세조회URL: "https://gov.kr.evil.com/" }), row("long", "보건복지부", { 전화문의: "관할 세무서", 수정일시: "20251201000000" })];
  const now = Date.parse("2027-01-10T10:00:00+09:00");
  const items = pick(rows, rows.map((r) => ({ 서비스ID: r.서비스ID, JA0110: ({ young: 18, sixty: 60 } as Record<string, number>)[r.서비스ID] ?? 65, JA0111: 120 })), now);
  assert.deepEqual(items.map((b) => [b.id, b.place]), [["gov24-h", "해운대구"], ["gov24-j", "중구"], ["gov24-b", "부산"], ["gov24-metro", "부산"], ["gov24-n", "전국"], ["gov24-long", "전국"]]);
  assert.deepEqual([items[0].title, items[0].telName, items[0].tel, items[0].source], ["혜택 h", "복지과", "051-000-0000", "정부24, 부산광역시 해운대구 (2026년 12월 1일 수정)"]);
  assert.equal(items[5].tel, undefined);
  const got = (id: number, gu: string | null, day: number) => welfareFor(db, { id, gu }, [], now + day * DAY, items).map((w) => w.id);
  assert.deepEqual(got(1, "해운대구", 0), ["gov24-h"]);
  assert.deepEqual(got(1, "해운대구", 0), ["gov24-h"]); // 같은 날 다시 봐도 하나다
  assert.deepEqual(got(1, "해운대구", 1), ["gov24-h", "gov24-b"]); // 오래된 것부터 보인다
  assert.deepEqual([got(2, null, 0), got(3, "경남 김해시", 0)], [["gov24-b"], ["gov24-n"]]);
  const base = welfareNow(now).map((w) => ({ ...w, checked: "" }));
  assert.deepEqual(welfareFor(db, { id: 4, gu: null }, base, now, []), base); // 받은 것이 없으면 적어 둔 소식만 보인다
});

test("신청기한이 지난 정부24 혜택은 보내지 않고, 이미 보낸 것도 뺀다", () => {
  assert.deepEqual(["2026.1.1.~2026.12.10.", "2026-05-18~2026-06-12", "2026. 8. 3.(월) ~ 2026. 8. 26.(수)", "2026. 2. 20.까지", "2026년 1월 1일 ~ 2026년 3월 5일"].map(dueOf), ["2026-12-10", "2026-06-12", "2026-08-26", "2026-02-20", "2026-03-05"]);
  // 끝나는 날이 분명하지 않으면 지우지 않는다
  for (const v of ["상시신청", "2026.03.01 ~ 예산 소진 시까지", "2026.12.01.", "2026-08 ~ 2026-09", "2025.1.1. ~ 2025.12.23.(시군별 집행마감일 상이)", "2026.1.1.~2026.13.40.", "", undefined]) assert.equal(dueOf(v), undefined);
  const now = Date.parse("2027-01-10T10:00:00+09:00");
  const row = { 서비스ID: "due", 서비스명: "겨울 난방비", 서비스목적요약: "어르신을 도와 드려요.", 소관기관명: "부산광역시", 소관기관유형: "시도", 상세조회URL: "https://plus.gov.kr/x", 사용자구분: "개인", 신청기한: "2027.1.1.~2027.1.11." };
  const items = pick([row], [{ 서비스ID: "due", JA0110: 65, JA0111: 120 }], now);
  const got = (id: number, day: number) => welfareFor(db, { id, gu: null }, [], now + day * DAY, items).map((w) => w.id);
  assert.deepEqual([got(1, 0), got(1, 1), got(1, 2), got(2, 2)], [["gov24-due"], ["gov24-due"], [], []]); // 마지막 날까지는 보인다
});

test("노인 구인정보는 부산에서 접수 중인 것만 골라 혜택과 함께 하루 하나씩 보내고, 접수가 끝나면 뺀다", () => {
  const job = (id: string, more: Record<string, string> = {}) => Object.entries({ jobId: id, stmId: "B", organYn: "N", deadline: "접수중", frDd: "20270105", toDd: "20270112", workPlcNm: "부산 중구", oranNm: "가나&amp;다", recrtTitle: "[중앙동]병원 건물 청소원 모집 ★★", ...more }).map(([k, v]) => `<${k}>${v}</${k}>`).join("");
  const list = [job("K1"), job("K2", { workPlcNm: "부산 해운대구", recrtTitle: "부산 LG메트로시티 아파트 미화원 채용합니다. (장애인 우대)", frDd: "20270101" }), job("K3", { workPlcNm: "서울 중구" }), job("K4", { toDd: "20270109" }), job("K5", { stmId: "A" }), job("K6", { deadline: "마감" }), job("K7"), job("K8")];
  const now = Date.parse("2027-01-10T10:00:00+09:00");
  const details = new Map(["K1", "K2", "K3", "K4", "K5", "K6"].map((id) => [id, `<age>60</age><clerk>홍길동</clerk><clerkContt>${id === "K1" ? "051-000-0000" : "담당자"}</clerkContt>`]));
  details.set("K7", "<age>70</age>"); // 65세는 지원할 수 없다. K8은 상세 정보를 받지 못했다
  const jobs = pickJobs(list, details, now);
  assert.deepEqual(jobs.map((j) => [j.id, j.place, j.title, j.tel, j.until]), [["job-K1", "중구", "중구 일자리, 병원 건물 청소원", "051-000-0000", "2027-01-12"], ["job-K2", "해운대구", "해운대구 일자리, 아파트 미화원", undefined, "2027-01-12"]]);
  assert.equal(jobs[0].source, "한국노인인력개발원 구인정보, 가나&다 (2027년 1월 12일까지 접수)");
  assert.ok(jobs[0].url.startsWith("https://www.work24.go.kr/") && jobs[0].url.includes("wantedAuthNo=K1&"));
  assert.ok(!JSON.stringify(jobs).includes("홍길동")); // 담당자 이름은 담지 않는다
  const benefit = (id: string) => ({ ...jobs[0], id, place: "전국", title: id, until: undefined });
  const got = (id: number, gu: string | null, day: number) => welfareFor(db, { id, gu }, [], now + day * DAY, [benefit("gov24-a"), benefit("gov24-b"), ...jobs]).map((w) => w.id);
  assert.deepEqual(got(1, "해운대구", 0), ["gov24-a", "job-K2"]); // 사는 구의 일자리부터 보낸다
  assert.deepEqual(got(1, "해운대구", 0), ["gov24-a", "job-K2"]); // 같은 날 다시 봐도 하나씩이다
  assert.deepEqual(got(1, "해운대구", 1), ["gov24-a", "job-K2", "gov24-b", "job-K1"]);
  assert.deepEqual(got(1, "해운대구", 3), ["gov24-a", "gov24-b"]); // 접수가 끝난 일자리는 빠지고 새로 보내지도 않는다
  assert.deepEqual([got(2, "경남 김해시", 0), got(2, "경남 김해시", 1)], [["gov24-a"], ["gov24-a", "gov24-b"]]); // 부산 밖에는 일자리를 보내지 않는다
});

test("사는 곳은 두 사람 모두 허락했을 때만 소개에 쓴다", () => {
  const same = () => call(1, "GET friends").picks.find((p: { id: number }) => p.id === 2).same;
  assert.ok(same().includes("부산진구"));
  run(db, "UPDATE users SET show_gu=0 WHERE id=2");
  assert.ok(!same().includes("부산진구"));
});

test("숨긴 이웃은 다시 소개하지 않는다", () => {
  call(1, "GET friends");
  call(1, "POST picks/2", { action: "hide" });
  assert.ok(!call(1, "GET friends").picks.some((p: { id: number }) => p.id === 2));
});

test("새 이웃 만나기는 친구 탭과 같은 세 명이고 공개한 것만 담는다", () => {
  const { picks } = call(1, "GET meet");
  assert.deepEqual(picks.map((p: { id: number }) => p.id), call(1, "GET friends").picks.map((p: { id: number }) => p.id));
  assert.deepEqual([picks[0].nick, picks[0].interests, picks[0].gu, picks[0].photo], ["정호", ["시장 나들이", "사진", "산책"], "부산진구", null]);
  run(db, "UPDATE users SET show_gu=0 WHERE id=2");
  const p = call(1, "GET meet").picks.find((x: { id: number }) => x.id === 2);
  assert.equal(p.gu, null);
  run(db, "UPDATE users SET recommend=0 WHERE id=1");
  assert.deepEqual(call(1, "GET meet"), { on: false, picks: [] });
  status(403, () => call(9, "GET meet"));
});

test("사진은 이웃 소개를 켠 사람끼리만 보이고 차단하면 막힌다", () => {
  const u = (id: number) => getUser(db, id)!;
  const { id } = setPhoto(db, u(2), "none");
  assert.equal(call(1, "GET meet").picks.find((p: { id: number }) => p.id === 2).photo, id);
  assert.equal(readableMedia(db, u(1), id).id, id);
  status(403, () => readableMedia(db, u(9), id));
  status(422, () => call(2, "POST posts", { mediaId: id })); // 사진을 글에 붙일 수 없다
  for (const who of [1, 2]) {
    run(db, "UPDATE users SET recommend=0 WHERE id=?", who);
    status(403, () => readableMedia(db, u(1), id));
    run(db, "UPDATE users SET recommend=1 WHERE id=?", who);
  }
  call(2, "POST blocks", { userId: 1 });
  status(403, () => readableMedia(db, u(1), id));
  status(403, () => setPhoto(db, u(9), "none"));
});

test("친구 요청에도 보낸 이웃의 사진이 같은 규칙으로 보인다", () => {
  const { id: from } = call(1, "GET friends").requests[0].user;
  const photo = () => call(1, "GET friends").requests[0].user.photo;
  assert.equal(photo(), null);
  const { id } = setPhoto(db, getUser(db, from)!, "none");
  assert.equal(photo(), id);
  for (const who of [1, from]) {
    run(db, "UPDATE users SET recommend=0 WHERE id=?", who);
    assert.equal(photo(), null);
    run(db, "UPDATE users SET recommend=1 WHERE id=?", who);
  }
  // 수락한 뒤 친구 목록에도 같은 사진이 이어진다
  call(1, `PATCH connections/${call(1, "GET friends").requests[0].id}`, { action: "accept" });
  const friend = () => call(1, "GET friends").friends.find((f: { user: { id: number } }) => f.user.id === from).user.photo;
  assert.equal(friend(), id);
  // 편지함, 대화방, 이야기방, 댓글, 받은 답장에도 이어진다
  const { id: post } = call(from, "POST posts", { room: "free", text: "사진을 올렸어요" });
  const { id: mine } = call(1, "POST posts", { room: "free", text: "반가워요" });
  call(from, `POST posts/${mine}/replies`, { text: "저도요" });
  const box = call(1, "GET mailbox").boxes.find((b: { user: { id: number } }) => b.user.id === from);
  const all = () => [box.user, call(1, `GET mailbox/${box.id}`).user, call(1, `GET posts/${post}`).author, call(1, `GET posts/${mine}`).list[0].author, call(1, "GET inbox").replies[0].author].map((u) => u.photo);
  assert.deepEqual(all(), [id, id, id, id, id]);
  run(db, "UPDATE users SET recommend=0 WHERE id=?", from);
  assert.equal(friend(), null);
  assert.deepEqual(all().slice(1), [null, null, null, null]);
  assert.equal(call(from, `GET posts/${post}`).author.photo, id); // 본인에게는 늘 보인다
});

test("사진을 바꾸거나 지우거나 떠나면 이전 사진이 남지 않는다", () => {
  const left = () => db.prepare("SELECT id FROM media WHERE purpose='photo'").all().map((m) => m.id);
  setPhoto(db, getUser(db, 2)!, "none");
  const { id } = setPhoto(db, getUser(db, 2)!, "none");
  assert.deepEqual(left(), [id]);
  call(2, "DELETE me/photo");
  assert.deepEqual([left(), getUser(db, 2)!.photo_id], [[], null]);
  setPhoto(db, getUser(db, 2)!, "none");
  call(2, "DELETE me");
  assert.deepEqual(left(), []);
});

test("신고된 사진은 운영자만 확인하고, 숨기면 지워진다", () => {
  const { id } = setPhoto(db, getUser(db, 2)!, "none");
  call(1, "POST reports", { kind: "photo", target: id, reason: "그 밖의 이유" });
  const r = call(9, "GET admin").reports[0];
  assert.deepEqual([r.photo, r.author.nick], [id, "정호"]);
  assert.equal(readableMedia(db, getUser(db, 9)!, id).id, id);
  call(9, `PATCH admin/reports/${r.id}`, { action: "hide" });
  assert.equal(getUser(db, 2)!.photo_id, null);
  status(404, () => readableMedia(db, getUser(db, 1)!, id));
  run(db, "UPDATE users SET recommend=0 WHERE id=1");
  const again = setPhoto(db, getUser(db, 2)!, "none").id;
  status(404, () => call(1, "POST reports", { kind: "photo", target: again, reason: "그 밖의 이유" })); // 볼 수 없는 사진
});

test("모두 알린 화면에서 한 번 동의하면 음성, 편지 정리, AI 대화가 함께 켜지고 함께 꺼진다", () => {
  const flags = () => { const m = session(db, getUser(db, 1)).me!; return [m.speech, m.tidyLetter, m.talk]; };
  call(1, "POST me/speech", { on: true });
  assert.deepEqual(flags(), [true, false, false]); // 일부만 알린 동의를 넓히지 않는다
  call(1, "POST me/speech", { on: true, all: true });
  assert.deepEqual(flags(), [true, true, true]);
  call(1, "POST me/speech", { on: false });
  assert.deepEqual(flags(), [false, false, false]);
});

test("AI 정리는 편지 정리에 따로 동의한 회원만, 하루 서른 번까지 쓴다", () => {
  const ask = (text = "내일 보입시더") => tidyInput(db, getUser(db, 1), { text, letter: true });
  status(401, () => tidyInput(db, undefined, { text: "잠" }));
  call(1, "POST me/speech", { on: true });
  status(403, () => ask()); // 말로 쓰기만 동의한 상태
  call(1, "POST me/speech", { on: true, tidyLetter: true });
  status(422, () => ask(" "));
  for (let k = 0; k < 30; k++) assert.equal(ask(), "내일 보입시더");
  status(429, () => ask());
  call(1, "POST me/speech", { on: false });
  assert.deepEqual([session(db, getUser(db, 1)).me!.speech, session(db, getUser(db, 1)).me!.tidyLetter], [false, false]);
});

test("AI가 비우거나 내용을 크게 보탠 글은 쓰지 않는다", () => {
  assert.equal(usable("어 요즘 잠이 잠이 안 와요", " 요즘 잠이 안 와요. "), "요즘 잠이 안 와요.");
  for (const bad of ["", null, 3, "가".repeat(80)]) assert.equal(usable("요즘 잠이 안 와요", bad), null);
});

test("가입할 때 말씀하신 문장을 선택지와 맞춘다", () => {
  const none = { interests: [], relation: [], gu: "" };
  const said = (t: string, now = {}) => choose(t, { ...none, ...now });
  assert.deepEqual(said("나는 산책하고 노래 좋아하고, 오전이 좋아요. 일흔두 살이고 부산진구 살아요. 말동무 찾아요").next, { interests: ["산책", "노래"], relation: ["말벗"], gu: "부산진구" });
  assert.deepEqual(said("꽃 키우고 장 보는 거 좋아해요 동네 친구 저녁에").next, { ...none, interests: ["화초", "시장 나들이"], relation: ["동네 친구"] });
  assert.deepEqual(said("말동무도 하고 같이 노래할 사람").next.relation, ["말벗", "노래 친구"]); // 여러 개를 함께 고른다
  // 겹치는 이름과 다른 뜻
  for (const [t, gu] of [["강서구요", "강서구"], ["저는 서구 살아요", "서구"], ["동래 살아요", "동래구"], ["동구 살아요", "동구"], ["기장에 살아요", "기장군"], ["해운대 살지", "해운대구"], ["수영 좋아해요", ""], ["부산진 쪽이에요", "부산진구"]]) assert.equal(said(t).next.gu, gu, t);
  assert.deepEqual(said("부산진구 살고 장기 둬요").next.interests, ["바둑·장기"]);
  // 빼기, 세 개 넘김, 못 알아들음
  const now = { interests: ["노래", "요리"] };
  assert.deepEqual(said("노래는 빼 주세요 사진 좋아요", now).next.interests, ["요리", "사진"]);
  const many = said("산책 노래 요리 사진");
  assert.deepEqual([many.next.interests, many.full], [["산책", "노래", "요리"], true]);
  const miss = said("글쎄 잘 모르겠네", now);
  assert.deepEqual([miss.next.interests, miss.added, miss.removed], [["노래", "요리"], [], []]);
});

test("취미 이야기방의 사진은 글을 볼 수 있는 사람만 본다", () => {
  const u = (id: number) => getUser(db, id)!;
  const snap = addSnap(db, u(1), "none").id;
  status(403, () => readableMedia(db, u(2), snap)); // 글과 함께 올리기 전
  status(403, () => call(2, "POST posts", { room: "hobby", photoId: snap, text: "남의 사진" }));
  status(422, () => call(1, "POST posts", { photoId: snap, text: "올릴 곳 없이 사진만" }));
  status(422, () => call(1, "POST posts", { room: "constructor", text: "없는 갈래" }));
  status(422, () => call(1, "POST posts", { room: "old", photoId: setPhoto(db, u(1), "none").id, text: "얼굴 사진" }));
  status(422, () => call(1, "POST posts", { room: "old", photoId: snap, text: "" }));
  const { id } = call(1, "POST posts", { room: "old", photoId: snap, text: "광안리에서 찍었어요" });
  status(422, () => call(1, "POST posts", { room: "old", photoId: snap, text: "두 번 쓰기" }));
  const seen = (uid: number, route: string) => call(uid, route).posts.find((p: { id: number }) => p.id === id);
  assert.deepEqual([seen(2, "GET memory").room, seen(2, "GET memory").photo], ["old", snap]);
  assert.equal(readableMedia(db, u(2), snap).id, snap);
  assert.equal(call(1, "GET posts/" + call(1, "POST posts", { room: "free", text: "점심 드셨어요?" }).id).room, "free"); // 사진 없이 한마디만
  // 차단하면 사진도 막힌다
  call(3, "POST blocks", { userId: 1 });
  status(403, () => readableMedia(db, u(3), snap));
  // 신고하면 운영자가 사진을 보고 숨길 수 있다
  call(2, "POST reports", { kind: "post", target: id, reason: "그 밖의 이유" });
  const [r] = call(9, "GET admin").reports;
  assert.equal(r.photo, snap);
  call(9, `PATCH admin/reports/${r.id}`, { action: "hide" });
  status(403, () => readableMedia(db, u(2), snap));
  // 글을 지우면 사진도 지워진다
  const again = addSnap(db, u(1), "none").id;
  const post = call(1, "POST posts", { room: "hobby", photoId: again, text: "뜨개질" }).id;
  call(1, `DELETE posts/${post}`);
  status(404, () => readableMedia(db, u(1), again));
  status(403, () => addSnap(db, u(9), "none"));
});

test("이야기방 사진은 하루 스무 장까지다", () => {
  for (let k = 0; k < 20; k++) addSnap(db, getUser(db, 1)!, "none");
  status(409, () => addSnap(db, getUser(db, 1)!, "none"));
});

test("예시 이야기마다 이웃의 댓글과 꽃이 있고, 다시 열어도 늘지 않으며 새 소식으로 뜨지 않는다", () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "ttobom-")), "talked.sqlite");
  let seen = "";
  for (let k = 0; k < 2; k++) {
    const d = openDb(file);
    const get = (id: number, at: string) => handle(d, getUser(d, id), "GET", [at]);
    const { posts } = get(1, "memory") as { posts: { id: number; replies: number; cheers: { like?: number }; cheer: string | null }[] };
    assert.equal(posts.length, 7);
    for (const p of posts) assert.ok(p.replies >= 1 && p.cheers.like! >= 1 && !p.cheer, `글 ${p.id}`);
    const now = JSON.stringify(posts.map((p) => [p.id, p.replies, p.cheers]));
    if (k) assert.equal(now, seen);
    seen = now;
    assert.deepEqual([1, 2].map((id) => session(d, getUser(d, id)).unread.news), [0, 0]);
    d.close();
  }
  fs.rmSync(path.dirname(file), { recursive: true });
});

test("예전 자료를 열어도 글은 그대로고 이야기방만 더해진다", () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "ttobom-")), "old.sqlite");
  const before = openDb(file);
  before.exec("DELETE FROM replies; DELETE FROM posts WHERE room IS NOT NULL; ALTER TABLE posts DROP COLUMN room; ALTER TABLE posts DROP COLUMN photo_id; ALTER TABLE posts DROP COLUMN art");
  const count = (d: DB) => d.prepare("SELECT COUNT(*) n FROM posts").get()!.n as number;
  const n0 = count(before);
  before.close();
  for (let k = 0; k < 2; k++) { // 두 번 열어도 한 번만 더한다
    const after = openDb(file);
    assert.equal(count(after), n0 + 4); // 취미·일상 예시 셋과 더보기를 보여줄 긴 이야기 하나
    after.close();
  }
  fs.rmSync(path.dirname(file), { recursive: true });
});

test("AI 캐릭터와의 대화는 동의한 회원만, 하루 쉰 번까지, 최근 스무 마디만 보낸다", () => {
  const u = (id: number) => getUser(db, id);
  const ask = (lines: unknown = [{ me: true, text: "심심해요" }], id = 1) => talkInput(db, u(id), { lines });
  status(401, () => talkInput(db, undefined, {}));
  // 손님은 화면에서 그때그때 동의하고, 브라우저마다와 손님 전체로 하루 횟수가 막힌다
  const hi = [{ me: true, text: "심심해요" }];
  status(403, () => talkInput(db, undefined, { lines: hi }, "손님0"));
  for (let i = 0; i < GUEST_LIMIT.each; i++) talkInput(db, undefined, { lines: hi, agree: true }, "손님0");
  status(429, () => talkInput(db, undefined, { lines: hi, agree: true }, "손님0"));
  for (let g = 1; g * GUEST_LIMIT.each < GUEST_LIMIT.all; g++) for (let i = 0; i < GUEST_LIMIT.each; i++) talkInput(db, undefined, { lines: hi, agree: true }, `손님${g}`);
  status(429, () => talkInput(db, undefined, { lines: hi, agree: true }, "새손님"));
  status(403, () => ask());
  status(403, () => ask(undefined, 9));
  call(1, "POST me/talk", { on: true });
  assert.deepEqual([!!u(1)!.talk_at, !!u(1)!.speech_at], [true, false]);
  for (const bad of [null, [], [null], [{ me: false, text: "안녕하세요" }], [{ me: true, text: " " }], [{ me: true, text: "가".repeat(501) }]]) status(422, () => ask(bad));
  const long = Array.from({ length: 41 }, (_, i) => ({ me: i % 2 === 0, text: `말 ${i}` }));
  const sent = ask(long);
  assert.deepEqual([sent.length, sent[0], sent.at(-1)], [19, { me: true, text: "말 22" }, { me: true, text: "말 40" }]);
  // 대답을 받은 것만 하루 횟수로 세고, 보낸 횟수는 따로 막는다
  for (let k = 1; k < TALK_LIMIT.each; k++) ask();
  ask();
  for (let k = 0; k < TALK_LIMIT.each; k++) talked(db, u(1)!);
  assert.throws(() => ask(), /50번을 다 쓰셨어요/);
  run(db, "DELETE FROM events WHERE name='talk'");
  for (let k = TALK_LIMIT.each + 1; k < TALK_LIMIT.tries; k++) ask();
  assert.throws(() => ask(), /이야기하기가 어려워요/);
  // 나눈 말은 저장하지 않는다
  assert.deepEqual(db.prepare("SELECT DISTINCT target FROM events WHERE name LIKE 'talk%'").all().map((e) => e.target), [null]);
  call(1, "POST me/speech", { on: false });
  assert.equal(u(1)!.talk_at, null);
});

test("인생 이야기는 한 사람에 한 편이고 본인만 보고 지운다", () => {
  const page = (id: number) => call(id, "GET book").page;
  assert.deepEqual([page(1).shared, page(1).sample], [true, true]); // 가상 이야기
  assert.equal(page(2), null);
  status(401, () => call(999, "GET book"));
  status(403, () => call(9, "GET book")); // 운영자도 볼 수 없다
  status(404, () => call(2, "PATCH book", { shared: true }));
  status(404, () => call(2, "POST book", { text: "아무 글" })); // 정리한 글은 서버만 저장한다
  const keep = (old: string, text: string, covered: string[] = []) => keepBook(db, 2, old, { text, covered });
  assert.equal(keep("", "저는 약속을 지켜요."), false); // 동의하지 않았다
  call(2, "POST me/talk", { on: true });
  assert.equal(keepBook(db, 2, "", null), false);
  assert.equal(bookLeft(db, getUser(db, 2)!).length, THEMES_ALL.length);
  assert.equal(keep("", "저는 약속을 지켜요.", ["지키며 살아온 것"]), true);
  assert.deepEqual(page(2), { text: "저는 약속을 지켜요.", shared: false, sample: false }); // 처음에는 나만 본다
  assert.deepEqual(bookLeft(db, getUser(db, 2)!), THEMES_ALL.filter((t) => t !== "지키며 살아온 것"));
  status(422, () => call(2, "PATCH book", {}));
  call(2, "PATCH book", { shared: true });
  assert.equal(keep("저는 약속을 지켜요.", "저는 약속을 지켜요."), true); // 새로 넣을 것이 없으면 그대로다
  assert.equal(page(2).shared, true);
  assert.equal(keep("저는 약속을 지켜요.", "저는 약속을 지켜요. 산책을 좋아해요."), true);
  assert.equal(page(2).shared, false); // 글이 바뀌면 다시 고른다
  call(2, "DELETE book");
  assert.equal(keep("저는 약속을 지켜요. 산책을 좋아해요.", "저는 약속을 지켜요. 산책을 좋아해요. 낚시도 해요."), false); // 정리하는 사이에 지우신 글을 되살리지 않는다
  assert.deepEqual([page(2), !!page(1)], [null, true]);
  call(1, "DELETE me");
  assert.equal(keepBook(db, 1, "", { text: "떠난 뒤의 글", covered: [] }), false);
  assert.equal(one<{ n: number }>(db, "SELECT COUNT(*) n FROM book")!.n, 0);
});

test("인생 이야기 글은 동의한 회원의 말씀으로만 만들고, 급한 말씀과 보태거나 빠뜨린 글은 쓰지 않는다", () => {
  const said = [{ me: true, text: "어릴 때 영도에 살았어요" }, { me: false, text: "바다가 가까웠겠네요." }];
  const ask = (lines: unknown = said, id = 2) => bookInput(db, getUser(db, id), { lines });
  status(401, () => bookInput(db, undefined, { lines: said }));
  status(403, () => ask());
  for (const id of [1, 2]) call(id, "POST me/talk", { on: true });
  assert.deepEqual(ask(), { old: "", lines: [said[0]] }); // 마지막 봄이의 말은 뺀다
  assert.match(ask(said, 1).old, /밥 한 끼/); // 지금까지의 글에 합친다
  for (const bad of [null, [], [null], [said[1]], [{ me: true, text: "죽고 싶어요" }]]) status(422, () => ask(bad));
  assert.deepEqual(ask([{ me: true, text: "살기 싫어요" }, { me: false, text: "109에 전화하세요." }, ...said]).lines, [said[0]]);
  for (let i = 2; i < BOOK_LIMIT; i++) ask();
  status(429, () => ask());
  assert.equal(call(2, "GET book").page, null); // 정리하기만 해서는 저장되지 않는다
  const ok = { text: "영도에 살았어요.", covered: ["고마운 사람", "x"] };
  assert.deepEqual(draftOf("", "영도에 살았어요", ok), { text: "영도에 살았어요.", covered: ["고마운 사람"] });
  for (const out of [null, {}, { text: "" }, { text: "가".repeat(200) }]) assert.equal(draftOf("", "영도에 살았어요", out), null);
  assert.equal(draftOf("가".repeat(100), "영도에 살았어요", ok), null); // 지금까지의 글이 빠졌다
});

test("여러 쪽이던 인생 이야기는 한 편으로 합치고 보여주기는 끈다", () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "book-")), "old.sqlite");
  const old = openDb(file);
  old.exec("DELETE FROM book; CREATE TABLE book_pages (id INTEGER PRIMARY KEY, user_id INTEGER, title TEXT, text TEXT, shared INTEGER, sample INTEGER, req_key TEXT, created_at INTEGER); INSERT INTO book_pages VALUES (1,1,'ㄱ','가상',1,1,NULL,1),(2,2,'ㄴ','하나.',1,0,'a',2),(3,2,'ㄷ','둘.',0,0,'b',3)");
  old.close();
  const now = openDb(file);
  assert.deepEqual(now.prepare("SELECT user_id, text, shared, sample FROM book WHERE user_id=2").all().map((r) => ({ ...r })), [{ user_id: 2, text: "하나. 둘.", shared: 0, sample: 0 }]);
  assert.equal(one(now, "SELECT 1 FROM sqlite_master WHERE name='book_pages'"), undefined);
  assert.ok(one(now, "SELECT 1 FROM book WHERE user_id=1 AND sample=1"));
  now.close();
  fs.rmSync(path.dirname(file), { recursive: true });
});

test("봄이의 대답은 질문으로 맺되 두 번 묻지 않는다", () => {
  assert.equal(joined("배를 타셨군요. ", " 무엇을 잡으셨어요?"), "배를 타셨군요. 무엇을 잡으셨어요?");
  assert.equal(joined("무엇을 잡으셨어요?", "누구와 타셨어요?"), "무엇을 잡으셨어요?");
  assert.equal(joined("편히 쉬세요.", ""), "편히 쉬세요.");
  assert.equal(joined(null, "누구와 타셨어요?"), "");
  // 하신 말씀을 따라 말하며 시작하면 그 문장을 뺀다. 그 말뿐이거나 따라 말한 것이 아니면 그대로 둔다
  assert.equal(fresh("영도에 사셨군요. 바닷바람이 셌겠어요.", "어릴 때 영도에 살았어요"), "바닷바람이 셌겠어요.");
  for (const t of ["영도에 사셨군요.", "참 든든하네요. 바닷바람이 셌겠어요.", "영도 바람은 유명하지요. 많이 추우셨어요?"]) assert.equal(fresh(t, "어릴 때 영도에 살았어요"), t);
  assert.equal(fresh(null, "네"), null);
  // 바로 앞에서 물었으면 또 묻지 않는다. 물어봐 달라고 하시거나 급한 말씀에는 묻는다
  const after = (bomi: string, said: string) => [{ me: true, text: "공장에 다녔어요" }, { me: false, text: bomi }, { me: true, text: said }];
  assert.deepEqual([asks([{ me: true, text: "심심해요" }], null), asks(after("고생하셨네요.", "네"), null), asks(after("어떤 일을 하셨어요?", "신발이요"), null), asks(after("어떤 일을 하셨어요?", "딴 거 물어봐 줘요"), null), asks(after("어떤 일을 하셨어요?", "가슴이 아파요"), "119")], [true, true, false, true, true]);
});

test("하루에 하나만 적던 복지 소식 기록을 지우지 않고 같은 날 둘을 적게 옮긴다", () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "welfare-")), "old.sqlite");
  const old = openDb(file);
  old.exec("DROP TABLE welfare_sent; CREATE TABLE welfare_sent (user_id INTEGER NOT NULL REFERENCES users(id), day TEXT NOT NULL, news TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (user_id, day), UNIQUE (user_id, news)); INSERT INTO welfare_sent VALUES (1, '2027-01-10', 'gov24-a', 5)");
  old.close();
  for (let k = 0; k < 2; k++) { // 두 번 열어도 그대로다
    const now = openDb(file);
    now.exec("INSERT OR IGNORE INTO welfare_sent VALUES (1, '2027-01-10', 'job-K1', 6)");
    assert.deepEqual(now.prepare("SELECT news, at FROM welfare_sent ORDER BY at").all().map((r) => [r.news, r.at]), [["gov24-a", 5], ["job-K1", 6]]);
    now.close();
  }
  fs.rmSync(path.dirname(file), { recursive: true });
});

test("AI 회사가 바뀌면 예전 동의를 한 번만 거둔다", () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "talk-")), "old.sqlite");
  const old = openDb(file);
  old.exec("UPDATE users SET talk_at=1 WHERE id=1; PRAGMA user_version = 0");
  old.close();
  const now = openDb(file);
  assert.equal(getUser(now, 1)!.talk_at, null);
  // 말동무 동의는 이미 구글로 다시 받았으므로, 글 정리와 댓글의 동의만 거둔다
  now.exec("UPDATE users SET talk_at=2, tidy_at=2, tidy_chat_at=2, comment_at=2 WHERE id=1; PRAGMA user_version = 1");
  now.close();
  const flags = (d: ReturnType<typeof openDb>) => { const u = getUser(d, 1)!; return [u.talk_at, u.tidy_at, u.tidy_chat_at, u.comment_at]; };
  const next = openDb(file);
  assert.deepEqual(flags(next), [2, null, null, null]);
  next.exec("UPDATE users SET tidy_at=3, tidy_chat_at=3, comment_at=3 WHERE id=1");
  next.close();
  const again = openDb(file);
  assert.deepEqual(flags(again), [2, 3, 3, 3]);
  again.close();
  fs.rmSync(path.dirname(file), { recursive: true });
});

test("가입 때 말로 하신 대답을 알아듣고 주소는 시·군·구까지만 남긴다", () => {
  const places: [string, string][] = [["해운대구 우동 1408번지 삼성아파트", "해운대구"], ["부산 진구 개금동", "부산진구"], ["서면에 살아예", "부산진구"], ["김해 살아요", "경남 김해시"], ["대구 중구요", "대구 중구"], ["부산 강서구 명지", "강서구"], ["서울 강서구", "서울 강서구"], ["중구요", "중구"], ["고성 살아요", ""], ["우리 식구랑 살아요", ""]];
  for (const [said, gu] of places) assert.equal(regionOf(said), gu, said);
  for (const [said, nick] of [["해운대댁이라고 불러 주세요", "해운대댁"], ["순이라고 불러줘", "순이"], ["제 별명은 동백이에요", "동백"], ["콩나물", "콩나물"], ["네, 해운대댁이에요", "해운대댁"], ["네, 있어요. 다들 순이라고 불러요", "순이"], ["친구들이 동백이라고 불러요", "동백"], ["해운대댁으로 불려요", "해운대댁"], ["다정이", "다정이"]]) assert.equal(nickOf(said), nick, said);
  for (const [said, has] of [["네", "yes"], ["네, 있어요", "yes"], ["없어요", "no"], ["아니요", "no"], ["딱히 없는데요", "no"], ["네, 해운대댁이에요", null], ["별명은 없고 순이라고 불러 주세요", null], ["콩나물", null]] as const) assert.equal(nickAnswer(said), has, said);
  const ages: [string, boolean | null][] = [["네", true], ["예 맞아요", true], ["네, 일흔둘이에요", true], ["72살입니다", true], ["만 65세 이상이에요", true], ["진작 넘었지요", true], ["예순다섯", true], ["52년생이라예", true], ["1950년생", true],
    ["아니요", false], ["네 예순넷이에요", false], ["64세", false], ["아직 안 됐어요", false], ["65세 이상이 아니에요", false], ["안 넘었어요", false], ["1970년생", false], ["61년생", null], ["뭐라고요", null], ["", null]];
  for (const [said, yes] of ages) assert.equal(over65Of(said, 2026), yes, said);
  // 기기 안의 음성 인식이 뭉개 적은 65~69세는 아니라고 하지 않고 다시 여쭙는다
  for (const said of ["네, 60여 달이에요.", "네, 688이에요.", "예순가 호비예요."]) assert.notEqual(over65Of(said, 2026), false, said);
  for (const said of ["예순이에요", "예순둘이에요", "육십 살", "육십사 세", "62이에요", "60살이에요"]) assert.equal(over65Of(said, 2026), false, said);
  for (const [said, w] of [["다시 말해 주세요", "again"], ["뭐라고요?", "again"], ["그냥 둘러볼래요", "browse"], ["가입은 안 할래요", "browse"], ["해운대댁이요", null], ["친구들이 다시 이야기하자고 해서 요즘 산에도 가고 노래도 불러요", null]] as const) assert.equal(wants(said), w, said);
  for (const [said, part] of [["별명이 틀렸어요", 1], ["제 이름은 그게 아니에요", 1], ["좋아하는 걸 바꿀래요", 2], ["사는 곳이 잘못됐어요", 3], ["산책을 좋아해요", null], ["동네 친구요", null], ["아니요", null]] as const) assert.equal(fixOf(said), part, said);
});

test("말씀 나누기는 하루 횟수가 있으며, 새 분류와 시·군·구만 저장한다", () => {
  const b = { kind: "likes", text: "산에 가요" };
  status(422, () => sortInput(db, { ...b, kind: "x" }));
  status(422, () => sortInput(db, { ...b, text: " " }));
  const id = join(db, { nick: "산까치", interests: ["등산", "노래", "<b>", 3], gu: "경남 김해시", over65: true });
  const u = getUser(db, id)!;
  assert.deepEqual([JSON.parse(u.interests), u.gu], [["등산", "노래"], "경남 김해시"]);
  assert.equal(getUser(db, join(db, { nick: "우동댁", interests: ["노래"], gu: "해운대구 우동 1408번지", over65: true }))!.gu, null);
  assert.ok(sortInput(db, b).known.includes("등산")); // 다른 분이 만든 분류를 함께 쓴다
  // 만나고 싶은 친구는 여러 개이고, 친구로 끝나는 이름만 받는다. 하나만 고르던 때의 값도 읽는다
  const pal = join(db, { nick: "낚시꾼", interests: ["낚시"], relation: ["말벗", "낚시 친구", "낚시 친구", "낚시", "<b> 친구", 3], over65: true });
  assert.deepEqual(snapshot(getUser(db, pal)!).relation, ["말벗", "낚시 친구"]);
  assert.ok(sortInput(db, { ...b, kind: "friend" }).known.includes("낚시 친구"));
  run(db, "UPDATE users SET relation='동네 친구' WHERE id=?", pal);
  assert.deepEqual(snapshot(getUser(db, pal)!).relation, ["동네 친구"]);
  for (let k = 0; k < 298; k++) sortInput(db, b);
  status(429, () => sortInput(db, b));
});

test("이웃에게 닿는 일은 동의와 본인 확인을 마친 뒤에만 한다", () => {
  const id = join(db, { nick: "새이웃", interests: ["노래"], over65: true });
  const u = () => getUser(db, id)!;
  assert.deepEqual([u().consent_at, u().speech_at, u().recommend], [null, null, 0]);
  const blockedAll = () => {
    for (const [route, b] of [["POST posts", { room: "free", text: "안녕" }], ["POST posts/13/replies", { text: "안녕" }], ["POST connections", { userId: 2, greeting: "안녕" }]] as const) status(403, () => call(id, route, b));
    status(403, () => addSnap(db, u(), "none"));
  };
  blockedAll();
  call(id, "GET posts/13"); // 읽기는 된다
  call(1, "POST connections", { userId: id, greeting: "반갑습니다" });
  const req = call(id, "GET friends").requests[0].id;
  status(403, () => call(id, `PATCH connections/${req}`, { action: "accept" }));
  status(403, () => addId(db, u(), "none"));
  status(403, () => call(id, "POST me/id-sample"));
  status(422, () => call(id, "POST me/agree", { share: true }));
  call(id, "POST me/agree", { share: true, card: true, meet: true });
  const photo = addId(db, u(), "none").id;
  blockedAll();
  assert.ok(!call(2, "GET friends").picks.some((p: { id: number }) => p.id === id));
  // 신분증은 기다리는 동안 운영자만 본다
  assert.equal(readableMedia(db, getUser(db, 9)!, photo).id, photo);
  status(403, () => readableMedia(db, getUser(db, 1)!, photo));
  status(403, () => call(1, "GET admin"));
  status(403, () => call(id, `PATCH admin/ids/${id}`, { action: "approve" }));
  call(9, `PATCH admin/ids/${id}`, { action: "retry" });
  assert.deepEqual([u().id_state, u().id_photo, !!db.prepare("SELECT 1 FROM media WHERE id=?").get(photo)], ["retry", null, false]);
  const again = addId(db, u(), "none").id;
  call(9, `PATCH admin/ids/${id}`, { action: "approve" });
  assert.equal(u().id_photo, again); // 확인한 뒤에도 보관하지만 운영자도 다시 보지 못한다
  status(403, () => readableMedia(db, getUser(db, 9)!, again));
  call(id, `PATCH connections/${req}`, { action: "accept" });
  call(id, "POST posts", { room: "free", text: "안녕하세요" });
  // 동의를 거두면 사진을 지우고 다시 막는다
  call(id, "DELETE me/id");
  assert.deepEqual([u().id_state, u().id_photo, u().consent_at, !!db.prepare("SELECT 1 FROM media WHERE id=?").get(again)], [null, null, null, false]);
  status(403, () => call(id, "POST posts", { room: "free", text: "안녕" }));
});

test("시연용 배포에서 서버가 바뀌어도 가입한 회원을 되살리고, 예시 회원은 바꾸지 못한다", () => {
  const id = join(db, { nick: "새이웃", interests: ["등산"], gu: "해운대구", over65: true });
  verify(id);
  call(id, "POST me/speech", { on: true });
  const kept = JSON.parse(JSON.stringify(snapshot(getUser(db, id)!)));
  const other = openDb(":memory:");
  assert.equal(getUser(other, id), undefined);
  assert.deepEqual(JSON.parse(JSON.stringify(snapshot(restore(other, id, kept)!))), kept);
  assert.equal(restore(other, id, { ...kept, nick: "새별명" })!.nick, "새별명");
  assert.equal(restore(other, 1, { ...kept, id: 1 })!.nick, "박금자");
  assert.equal(restore(other, 9, { ...kept, id: 9 })!.role, "admin");
  assert.equal(restore(other, 5000, kept), undefined);
  call(id, "DELETE me");
  assert.equal(restore(db, id, kept), undefined); // 떠난 회원은 되살리지 않는다
  other.close();
});

test("발표용 데모에서는 본인 확인 없이 모든 기능을 쓰고, 일반 배포에서는 늘 확인한다", () => {
  const env = process.env as Record<string, string | undefined>;
  const mode = (require: string, node?: string, open?: string) => { for (const [k, v] of [["REQUIRE_ID", require], ["NODE_ENV", node], ["OPEN_DEMO", open]] as const) if (v === undefined) delete env[k]; else env[k] = v; };
  const old = [env.NODE_ENV, env.OPEN_DEMO];
  try {
    mode("");
    const id = join(db, { nick: "새이웃", interests: ["노래"], over65: true });
    call(id, "POST posts", { room: "free", text: "안녕하세요" });
    call(id, "POST posts/13/replies", { text: "안녕하세요" });
    addSnap(db, getUser(db, id)!, "none");
    assert.ok(call(id, "GET friends").picks.length); // 추천 친구도 바로 나온다
    call(1, "POST connections", { userId: id, greeting: "반갑습니다" });
    const req = call(id, "GET friends").requests[0].id;
    call(id, `PATCH connections/${req}`, { action: "accept" });
    call(id, `POST mailbox/${req}/letters`, { text: "반가워요" });
    // 음성과 AI 동의 화면은 건너뛰지만, 동의했다고 적어 두지는 않는다
    const u = getUser(db, id)!;
    assert.equal(tidyInput(db, u, { text: "안녕" }), "안녕");
    assert.deepEqual([snapshot(u).speech, snapshot(u).tidyLetter, snapshot(u).talk], [false, false, false]);
    mode("", "production", "1");
    call(id, "POST posts", { room: "free", text: "배포한 데모" });
    // 누구나 들어올 수 있으므로, 봄이와 이야기하는 손님에게는 데모에서도 동의를 받는다
    status(403, () => talkInput(db, undefined, { lines: [{ me: true, text: "안녕" }] }, "데모손님"));
    mode("", "production");
    status(403, () => tidyInput(db, u, { text: "안녕" }));
    status(403, () => call(id, "POST posts", { room: "free", text: "일반 배포" }));
    status(403, () => call(id, `POST mailbox/${req}/letters`, { text: "일반 배포" }));
    mode("1", "production", "1");
    status(403, () => call(id, "POST posts", { room: "free", text: "확인 켬" }));
  } finally {
    mode("1", ...(old as [string?, string?]));
  }
});

test("주민번호 앞자리 오른쪽을 지울 곳으로 찾는다", () => {
  const line = (t: string) => [...t].map((text, i) => ({ text, bbox: { x0: i * 10, y0: 100, x1: i * 10 + 8, y1: 114 } }));
  const [b] = backSpots(line("520101-2000000"));
  assert.ok(b.x > 58 && b.x < 70 && b.x + b.w > 138 && b.y < 100 && b.y + b.h > 114, JSON.stringify(b));
  assert.equal(backSpots(line("520101-")).length, 1); // 가리고 찍어도 같은 곳을 지운다
  assert.equal(backSpots(line("991399-")).length, 0);
  assert.equal(backSpots(line("2010")).length, 0);
});

test("급한 말씀에는 AI와 상관없이 도움 전화를 보여준다", () => {
  for (const t of ["이제 그만 죽고 싶어요", "살기 싫다", "자살 생각이 나요"]) assert.equal(helpFor(t), "109", t);
  for (const t of ["가슴이 너무 아파요", "숨을 못 쉬겠어", "숨도 못 쉬겠어요", "아까 쓰러졌어요"]) assert.equal(helpFor(t), "119", t);
  for (const t of ["배고파 죽겠어요", "마음이 아파요", "무릎이 아파요", "숨은 이야기 해 줄까"]) assert.equal(helpFor(t), null, t);
  // 둘 다 있으면 119와 109를 함께 보여준다. AI의 판단과 서버의 판단이 달라도 같다
  for (const t of ["죽고 싶고 지금 숨도 못 쉬겠어", "가슴이 너무 아파서 죽고 싶어"]) assert.equal(helpFor(t), "both", t);
  assert.deepEqual([mixHelp("109", "119"), mixHelp("both", "109"), mixHelp(null, "119"), mixHelp("109", null), mixHelp("109", "109"), mixHelp(null, null)], ["both", "both", "119", "109", "109", null]);
});

test("박금자의 편지함에는 상태가 다른 가상 대화 세 개가 있고, 추천에는 나오지 않는다", () => {
  const boxes = call(1, "GET mailbox").boxes as { id: number; unread: number; user: { nick: string } }[];
  assert.deepEqual(boxes.map((b) => [b.user.nick, b.unread]).sort(), [["복순", 0], ["영길", 1], ["옥자", 0]]);
  assert.deepEqual(boxes.map((b) => [b.user.nick, call(1, `GET mailbox/${b.id}`).wait]).filter(([, w]) => w).map(([n]) => n), ["복순"]);
  for (const id of [2, 3, 4, 5]) assert.ok(!call(id, "GET friends").picks.some((x: { id: number }) => [6, 7, 8].includes(x.id)));
});

test("카테고리에 없는 대답도 받고, 누구에게나 맞는 답은 같은 점으로 세지 않는다", async () => {
  for (const t of ["TV 보기", "손주 보기", "이것저것", "커피"]) assert.ok(isTag(t), t);
  for (const t of ["<b>", "", " 커피", "가".repeat(13)]) assert.ok(!isTag(t), t);
  for (const t of ["또래 친구", "재미있는 친구", "누구나", "말벗"]) assert.ok(isFriend(t), t);
  assert.ok(!isFriend("낚시"));
  // AI를 쓸 수 없어도 딱히 없다거나 아무나 좋다는 대답은 받는다
  const key = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    assert.deepEqual(await sort("likes", "딱히 없어요"), { items: ["이것저것"] });
    assert.deepEqual(await sort("friend", "아무나 괜찮아요"), { items: ["누구나"] });
    assert.deepEqual(await sort("likes", "산책이요"), { items: ["산책"] });
    assert.deepEqual(await sort("likes", "거시기 있잖아"), { items: null });
  } finally { if (key) process.env.GEMINI_API_KEY = key; }
  const two = ["두루댁", "두루아재"].map((nick) => getUser(db, join(db, { nick, interests: ["이것저것"], relation: ["누구나"], over65: true }))!);
  assert.deepEqual(score(two[0], two[1]), { points: 0, same: [] });
  assert.ok(!sortInput(db, { kind: "friend", text: "아무나" }).known.includes("누구나"));
});

test("보관해도 되는지는 분명히 좋다고 하실 때만 동의로 듣는다", () => {
  for (const t of ["예", "네, 그러세요", "그렇게 해 주세요", "좋아요", "응 맡아 줘", "해도 돼요"]) assert.equal(storeOf(t), true, t);
  for (const t of ["아니요", "싫어요", "네, 하지 마세요", "안 할래요", "그건 안 돼요", "필요 없어요", "됐어요"]) assert.equal(storeOf(t), false, t);
  for (const t of ["네?", "글쎄요", "잘 모르겠어요", "네, 생각 좀 해 보고요", "괜찮아요", "오늘 날씨가 좋네"]) assert.equal(storeOf(t), null, t);
});

test("편지처럼 따로 동의받지 않은 글은 발표용 데모에서만 AI 음성으로 읽고, 하루 횟수를 막는다", () => {
  const before = process.env.REQUIRE_ID;
  try {
    process.env.REQUIRE_ID = "1";
    assert.throws(() => voiceInput("a", { text: "편지예요", personal: true }), (e: ApiError) => e.status === 403);
    assert.deepEqual(voiceInput("a", { text: " 안내예요 ", slow: true }), { text: "안내예요", slow: true });
    process.env.REQUIRE_ID = "";
    assert.equal(voiceInput("a", { text: "편지예요", personal: true }).text, "편지예요");
  } finally {
    if (before === undefined) delete process.env.REQUIRE_ID; else process.env.REQUIRE_ID = before;
  }
  assert.throws(() => voiceInput("a", { text: "가".repeat(2001) }), (e: ApiError) => e.status === 422);
  for (let i = 0; i < VOICE_LIMIT.each; i++) voiceInput("b", { text: "안녕" });
  assert.throws(() => voiceInput("b", { text: "안녕" }), (e: ApiError) => e.status === 429);
  assert.equal(voiceInput("c", { text: "안녕" }).text, "안녕");
});
