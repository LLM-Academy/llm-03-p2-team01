import assert from "node:assert/strict";
import { test } from "node:test";
import { keep, push, START, ZOOM_MAX } from "../lib/crop.ts";

const wide = { w: 1600, h: 1200 };
test("프로필 사진: 밀어도 사진 밖의 빈 곳은 보이지 않는다", () => {
  assert.deepEqual(push(wide, START, 9, 9), { x: 0.375, y: 0.5, zoom: 1 });
  assert.deepEqual(push(wide, START, -9, -9), { x: 0.625, y: 0.5, zoom: 1 });
  assert.deepEqual(push({ w: 500, h: 500 }, START, 1, 1), START);
});
test("프로필 사진: 확대하면 위아래로도 움직이고, 다시 줄이면 사진 안으로 돌아온다", () => {
  const up = push(wide, { ...START, zoom: 2 }, 0, 9);
  assert.deepEqual(up, { x: 0.5, y: 0.25, zoom: 2 });
  assert.deepEqual(keep(wide, { ...up, zoom: 1 }), START);
  assert.equal(keep(wide, { ...START, zoom: 99 }).zoom, ZOOM_MAX);
  assert.equal(keep(wide, { ...START, zoom: 0.1 }).zoom, 1);
});
