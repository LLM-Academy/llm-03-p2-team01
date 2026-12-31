import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { ApiError, getUser, handle, setPhoto } from "../lib/api.ts";
import { one, openDb, run, type DB } from "../lib/db.ts";
import { person } from "../lib/people.ts";
import { room } from "../lib/room.ts";

type P = { id: number; author: { id: number }; tie: { state: string } };
let db: DB;
let n = 0;
beforeEach(() => { process.env.REQUIRE_ID = "1"; db = openDb(":memory:"); });
const u = (id: number) => getUser(db, id);
const see = (me: number, id: number) => person<P>(db, u(me), id);
const write = (id: number, b: object) => (handle(db, u(id), "POST", ["posts"], { key: `p${n++}`, ...b }) as { id: number }).id;
const status = (code: number, fn: () => unknown) => assert.throws(fn, (e) => e instanceof ApiError && e.status === code);

test("그 사람이 취미 이야기방에 올린 글만 모은다", () => {
  const before = see(1, 2).posts.length;
  const hobby = write(2, { room: "hobby", text: "장기 한 판 두었어요" });
  const other = write(3, { room: "free", text: "점심 드셨어요?" });
  const { posts } = see(1, 2);
  assert.equal(posts.length, before + 1);
  assert.ok(posts.every((p) => p.author.id === 2) && posts.some((p) => p.id === hobby) && !posts.some((p) => p.id === other));
  handle(db, u(2), "DELETE", ["posts", String(hobby)]);
  assert.equal(see(1, 2).posts.length, before);
});

test("회원끼리만 보이고, 차단하면 서로 볼 수 없다", () => {
  assert.equal(see(1, 3).nick, "말순");
  assert.deepEqual([see(1, 3).mine, see(3, 3).mine], [false, true]);
  status(401, () => person(db, undefined, 3));
  status(404, () => see(1, 9)); // 운영자
  status(404, () => see(1, 12345));
  handle(db, u(3), "POST", ["blocks"], { userId: 1 });
  status(404, () => see(1, 3));
  status(404, () => see(3, 1));
});

test("올린 사진은 이웃 소개를 켠 사람끼리만 보이고, 본인에게는 늘 보인다", () => {
  const { id } = setPhoto(db, u(2)!, "none");
  assert.deepEqual([see(1, 2).photo, see(2, 2).photo], [id, id]);
  run(db, "UPDATE users SET recommend=0 WHERE id=1");
  assert.equal(see(1, 2).photo, null);
  run(db, "UPDATE users SET recommend=0 WHERE id=2");
  assert.equal(see(2, 2).photo, id);
});

test("공개하지 않은 사는 곳, 관심사는 남에게 보이지 않는다", () => {
  assert.deepEqual(see(1, 3).about.slice(0, 2), ["부산진구", "화초"]);
  run(db, "UPDATE users SET show_gu=0, recommend=0 WHERE id=3");
  assert.deepEqual(see(1, 3).about, []);
  assert.equal(see(3, 3).about.length, 3); // 본인에게는 관심사가 보인다
});

test("목록의 글에는 볼 수 있는 가장 최근 답장이 하나 보인다", () => {
  const id = write(2, { room: "hobby", text: "사진 찍고 왔어요" });
  const last = (me: number) => room<P>(db, u(me)).posts.find((p) => p.id === id)!.last;
  const reply = (me: number, text: string) => handle(db, u(me), "POST", ["posts", String(id), "replies"], { key: `r${n++}`, text });
  assert.equal(last(1), null);
  reply(3, "멋져요");
  reply(1, "저도 가고 싶어요 😊");
  assert.deepEqual([last(1), last(2)], [{ nick: "박금자", text: "저도 가고 싶어요 😊", mine: true }, { nick: "박금자", text: "저도 가고 싶어요 😊", mine: false }]);
  handle(db, u(2), "POST", ["blocks"], { userId: 1 });
  assert.equal(last(2)?.nick, "말순"); // 차단한 이웃의 답장은 건너뛴다
});

test("얼굴 반응은 글마다 하나만 고르고, 바꾸거나 거둘 수 있다", () => {
  const id = write(2, { room: "hobby", text: "장기 한 판 두었어요" });
  const cheer = (who: number, kind: unknown) => handle(db, u(who), "POST", ["posts", String(id), "cheer"], { kind }) as { cheers: object; cheer: string | null };
  assert.deepEqual(cheer(1, "like"), { cheers: { like: 1 }, cheer: "like" });
  // 받은 꽃은 글쓴이의 내 소식에만 보인다
  const flowers = (me: number) => (handle(db, u(me), "GET", ["inbox"]) as { flowers: { id: number; from: string[] }[] }).flowers.find((p) => p.id === id)?.from;
  assert.deepEqual([flowers(2), flowers(1)], [[u(1)!.nick], undefined]);
  assert.deepEqual(cheer(1, "wow"), { cheers: { wow: 1 }, cheer: "wow" });
  assert.deepEqual(cheer(3, "wow"), { cheers: { wow: 2 }, cheer: "wow" });
  assert.deepEqual(cheer(1, null), { cheers: { wow: 1 }, cheer: null });
  status(422, () => cheer(2, "like")); // 내 글
  status(403, () => cheer(9, "like")); // 운영자
  for (const bad of ["love", "toString", undefined, 1]) status(422, () => cheer(1, bad));
  // 차단한 이웃의 반응은 세지 않고, 그 이웃의 글에는 누를 수 없다
  handle(db, u(3), "POST", ["blocks"], { userId: 2 });
  const seen = (me: number) => (room(db, u(me)) as unknown as { posts: { id: number; cheers: object }[] }).posts.find((p) => p.id === id);
  assert.deepEqual(seen(2)!.cheers, {});
  assert.deepEqual(seen(1)!.cheers, { wow: 1 });
  status(404, () => cheer(3, "like"));
  // 확인받지 않은 회원은 누를 수 없고, 탈퇴하거나 글을 지우면 함께 지워진다
  run(db, "UPDATE users SET id_state=NULL WHERE id=1");
  status(403, () => cheer(1, "like"));
  handle(db, u(3), "DELETE", ["me"]);
  assert.equal(one(db, "SELECT 1 FROM cheers WHERE user_id=3"), undefined);
  run(db, "INSERT INTO cheers VALUES (?,4,'like')", id);
  handle(db, u(2), "DELETE", ["posts", String(id)]);
  assert.equal(one(db, "SELECT 1 FROM cheers WHERE post_id=?", id), undefined);
});
