import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { ApiError, getUser, handle } from "../lib/api.ts";
import { openDb, run, type DB } from "../lib/db.ts";
import { person } from "../lib/people.ts";

type P = { id: number; author: { id: number }; tie: { state: string } };
let db: DB;
let n = 0;
beforeEach(() => { process.env.REQUIRE_ID = "1"; db = openDb(":memory:"); });
const u = (id: number) => getUser(db, id);
const see = (me: number, id: number) => person<P>(db, u(me), id);
const write = (id: number, b: object) => (handle(db, u(id), "POST", ["posts"], { key: `p${n++}`, ...b }) as { id: number }).id;
const status = (code: number, fn: () => unknown) => assert.throws(fn, (e) => e instanceof ApiError && e.status === code);

test("그 사람이 취미 이야기방에 올린 글만 모으고, 고민방 글은 넣지 않는다", () => {
  const before = see(1, 2).posts.length;
  const hobby = write(2, { room: "hobby", text: "장기 한 판 두었어요" });
  const worry = write(2, { text: "요즘 잠이 안 와요" });
  const { posts } = see(1, 2);
  assert.equal(posts.length, before + 1);
  assert.ok(posts.every((p) => p.author.id === 2) && posts.some((p) => p.id === hobby) && !posts.some((p) => p.id === worry));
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

test("공개하지 않은 나이, 사는 곳, 관심사는 남에게 보이지 않는다", () => {
  assert.deepEqual(see(1, 3).about.slice(0, 2), ["75~79세", "부산진구"]);
  run(db, "UPDATE users SET show_age=0, show_gu=0, recommend=0 WHERE id=3");
  assert.deepEqual(see(1, 3).about, []);
  assert.equal(see(3, 3).about.length, 3); // 본인에게는 관심사가 보인다
});
