import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { ApiError, getUser } from "../lib/api.ts";
import { openDb, run, type DB } from "../lib/db.ts";
import { best, record } from "../lib/games.ts";

let db: DB;
beforeEach(() => { db = openDb(":memory:"); });
const u = (id: number) => getUser(db, id);
const status = (code: number, fn: () => unknown) => assert.throws(fn, (e) => e instanceof ApiError && e.status === code);

test("내 최고 기록은 더 높은 점수가 나올 때만 바뀐다", () => {
  assert.equal(best(db, u(1), "marble"), null);
  assert.deepEqual(record(db, u(1), "marble", { score: 500, stage: 2 }).fresh, true);
  const low = record(db, u(1), "marble", { score: 300, stage: 4 });
  assert.equal(low.fresh, false);
  assert.deepEqual([low.best?.score, low.best?.stage], [500, 2]);
  assert.equal(record(db, u(1), "marble", { score: 500, stage: 3 }).best?.stage, 3, "점수가 같으면 더 높은 단계를 남긴다");
  assert.equal(record(db, u(1), "marble", { score: 900, stage: 5 }).fresh, true);
  assert.deepEqual([best(db, u(1), "marble")?.score, best(db, u(1), "marble")?.stage], [900, 5]);
});

test("기록은 회원마다 따로이고 다른 회원의 기록은 보이지 않는다", () => {
  record(db, u(1), "marble", { score: 700, stage: 3 });
  assert.equal(best(db, u(2), "marble"), null);
  record(db, u(2), "marble", { score: 100, stage: 1 });
  assert.equal(best(db, u(1), "marble")?.score, 700);
});

test("0점은 저장해도 새 기록이라고 하지 않는다", () => {
  assert.equal(record(db, u(1), "marble", { score: 0, stage: 1 }).fresh, false);
  assert.equal(best(db, u(1), "marble")?.score, 0);
});

test("손님과 떠난 회원은 기록을 남기지 않고, 이상한 값과 없는 게임은 막는다", () => {
  assert.equal(best(db, undefined, "marble"), null);
  status(401, () => record(db, undefined, "marble", { score: 100, stage: 1 }));
  run(db, "UPDATE users SET status='left' WHERE id=3");
  status(401, () => record(db, u(3) ?? { ...u(1)!, status: "left" }, "marble", { score: 100, stage: 1 }));
  for (const bad of [{ score: -1, stage: 1 }, { score: 1.5, stage: 1 }, { score: "100", stage: 1 }, { score: 100, stage: 0 }, { score: 99_999_999, stage: 1 }, {}]) {
    status(422, () => record(db, u(1), "marble", bad));
  }
  status(404, () => record(db, u(1), "tetris", { score: 100, stage: 1 }));
  status(404, () => best(db, u(1), "tetris"));
});
