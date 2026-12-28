import assert from "node:assert/strict";
import { test } from "node:test";
import { getUser, handle, join } from "../lib/api.ts";
import { addDemoFriends, openDb, run, type DB } from "../lib/db.ts";

type Box = { id: number; unread: number; user: { nick: string } };
const get = (db: DB, id: number, path: string) => handle(db, getUser(db, id), "GET", path.split("/")) as { boxes: Box[]; letters: { id: number }[]; friends: unknown[] };
const signUp = (db: DB, nick: string) => join(db, { over65: true, nick, interests: ["노래"], relation: "말벗", gu: "부산진구" });

test("새로 가입한 회원에게 가상 친구 세 명과 대화 세 개를 한 번만 만든다", () => {
  const db = openDb(":memory:");
  const [a, b] = [signUp(db, "하나"), signUp(db, "두리")];
  for (const id of [a, a, b]) addDemoFriends(db, id);
  for (const id of [a, b]) {
    const { boxes } = get(db, id, "mailbox");
    assert.deepEqual(boxes.map((x) => [x.user.nick, x.unread]).sort(), [["복순", 0], ["영길", 1], ["옥자", 0]]);
    assert.equal(get(db, id, "friends").friends.length, 3);
    for (const x of boxes) assert.ok(Number.isSafeInteger(x.id) && get(db, id, `mailbox/${x.id}`).letters.every((l) => Number.isSafeInteger(l.id)));
  }
  assert.equal(get(db, 1, "mailbox").boxes.length, 3);
  // 친구를 끊으면 다시 생기지 않는다
  run(db, "UPDATE connections SET status='removed' WHERE a=6 AND b=?", a);
  addDemoFriends(db, a);
  assert.equal(get(db, a, "mailbox").boxes.length, 2);
});

test("박금자가 처음 이웃과 모두 친구가 되어도 새 가상 이웃 세 명을 소개한다", () => {
  const db = openDb(":memory:");
  const picks = () => (handle(db, getUser(db, 1), "GET", ["meet"]) as { picks: { nick: string }[] }).picks.map((p) => p.nick);
  assert.deepEqual(picks(), ["정호", "동수", "순자"]); // 처음 자료의 순서는 그대로다
  run(db, "DELETE FROM picks");
  run(db, "UPDATE users SET recommend=0 WHERE id IN (2,3,4,5)");
  assert.deepEqual(picks(), ["미자", "상철", "기태"]);
});
