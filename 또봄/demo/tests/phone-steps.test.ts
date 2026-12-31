import assert from "node:assert/strict";
import { test } from "node:test";
import { readPhoneSteps } from "../lib/phone-steps.ts";

const now = Date.parse("2026-12-31T00:30:00+09:00");

test("휴대전화 걸음: 한국 날짜로 오늘과 어제를 나누고, 기록이 없으면 0과 구분한다", () => {
  const saved = `2026-12-30=4120&2026-12-31=0&at=${now}&since=2026-12-20`;
  assert.deepEqual(readPhoneSteps(saved, now), { today: 0, yesterday: 4120, at: now, first: false });
  // 다음 날 다시 재지 않으면 어제 값을 오늘 걸음으로 보여주지 않는다
  assert.deepEqual(readPhoneSteps(saved, now + 86_400_000), { today: null, yesterday: 0, at: now, first: false });
  assert.equal(readPhoneSteps(`at=${now}&since=2026-12-31`, now)?.first, true);
});
test("휴대전화 걸음: 앱으로 연 적이 없거나 값이 이상하면 쓰지 않는다", () => {
  assert.equal(readPhoneSteps(null, now), null);
  assert.equal(readPhoneSteps("2026-12-31=100", now), null);
  assert.equal(readPhoneSteps(`2026-12-31=-5&at=${now}`, now)?.today, null);
});
