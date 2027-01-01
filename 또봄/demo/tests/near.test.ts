import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { ApiError, getUser, handle, join, recommend, restore, snapshot } from "../lib/api.ts";
import { openDb, run, type DB } from "../lib/db.ts";
import { blur, kmBetween } from "../lib/near.ts";

let db: DB;
beforeEach(() => { process.env.REQUIRE_ID = "1"; db = openDb(":memory:"); });
const spot = (id: number, b: Record<string, unknown>) => handle(db, getUser(db, id), "POST", ["me", "spot"], b);
const picks = (id: number) => recommend(db, getUser(db, id)!).map((p) => p.id);

test("거리를 재고, 좌표는 약 1km로 뭉뚱그린다", () => {
  const km = kmBetween({ lat: 35.16, lng: 129.05 }, { lat: 35.16, lng: 129.16 });
  assert.ok(km > 9.9 && km < 10.1, String(km));
  assert.deepEqual(blur({ lat: 35.157812, lng: 129.059034 }), { lat: 35.16, lng: 129.06 });
});

test("위치를 켜면 3km 안의 이웃만 소개하고, 끄면 지금까지처럼 소개한다", () => {
  const before = picks(1);
  assert.equal(before.length, 3);
  spot(1, { lat: 35.157812, lng: 129.059034 });
  assert.deepEqual([getUser(db, 1)!.lat, getUser(db, 1)!.lng], [35.16, 129.06]);
  const close = picks(1);
  assert.deepEqual([...close].sort((a, b) => a - b), [2, 11]); // 부산진구의 정호와 남구의 기태(약 2.9km). 말순은 이미 친구 요청을 보내와 소개하지 않는다
  // 전에 거리를 넓혀 둔 회원에게도 3km 안의 이웃만 소개한다
  run(db, "UPDATE users SET near_km=0 WHERE id=1");
  assert.deepEqual(picks(1), close);
  spot(1, { lat: 37.57, lng: 126.98 });
  assert.deepEqual(picks(1), []);
  // 위치를 켜지 않은 이웃은 거리를 모르므로 가까운 이웃으로 소개하지 않는다
  spot(1, { lat: 35.16, lng: 129.06 });
  run(db, "UPDATE users SET lat=NULL, lng=NULL WHERE id=2");
  assert.ok(!picks(1).includes(2));
  spot(1, { on: false });
  assert.equal(getUser(db, 1)!.lat, null);
  assert.ok(picks(1).includes(2));
});

test("소개 화면에는 구간만 담고 좌표와 정확한 거리는 담지 않는다", () => {
  spot(1, { lat: 35.16, lng: 129.06 });
  const { picks: list } = handle(db, getUser(db, 1), "GET", ["meet"], {}) as { picks: Record<string, unknown>[] };
  assert.ok(list.length);
  for (const p of list) { assert.equal(p.near, true); assert.ok(!("lat" in p) && !("lng" in p) && !("km" in p)); }
});

test("잘못된 값은 받지 않고, 떠나면 지우며, 시연용 배포의 쿠키로 되살린다", () => {
  const bad = (code: number, b: Record<string, unknown>) => assert.throws(() => spot(1, b), (e) => e instanceof ApiError && e.status === code);
  bad(422, {}); bad(422, { lat: "35", lng: 129 }); bad(422, { lat: 95, lng: 129 }); bad(422, { lat: NaN, lng: 129 }); bad(422, { km: 5 });
  const id = join(db, { nick: "가까운댁", interests: ["산책"], over65: true });
  spot(id, { lat: 35.16, lng: 129.06 });
  const kept = JSON.parse(JSON.stringify(snapshot(getUser(db, id)!)));
  const other = openDb(":memory:");
  const back = restore(other, id, kept)!;
  assert.deepEqual([back.lat, back.lng], [35.16, 129.06]);
  handle(db, getUser(db, id), "DELETE", ["me"], {});
  assert.deepEqual({ ...db.prepare("SELECT lat, lng FROM users WHERE id=?").get(id) }, { lat: null, lng: null });
});

test("내 정보에서 이웃 소개를 끄면 위치도 지우고, 켜 둔 채 고치면 그대로 둔다", () => {
  const id = join(db, { nick: "가까운댁", interests: ["산책"], over65: true });
  const save = (recommend: boolean) => handle(db, getUser(db, id), "PATCH", ["me"], { nick: "가까운댁", interests: ["산책"], recommend });
  spot(id, { lat: 35.16, lng: 129.06 });
  save(true);
  assert.equal(getUser(db, id)!.lat, 35.16);
  save(false);
  const u = getUser(db, id)!;
  assert.deepEqual([u.recommend, u.lat, u.lng], [0, null, null]);
});
