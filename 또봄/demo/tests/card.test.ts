import assert from "node:assert/strict";
import { test } from "node:test";
import { wrap } from "../lib/card.ts";

test("그림에 넣는 글은 낱말 사이에서 줄을 나누고, 직접 바꾼 줄은 그대로 둔다", () => {
  const w = (t: string) => wrap(t, 6, (s) => s.length);
  assert.deepEqual(w("오늘도 건강하세요"), ["오늘도", "건강하세요"]);
  assert.deepEqual(w("하나 둘\n셋"), ["하나 둘", "셋"]);
  assert.deepEqual(w("가나다라마바사아"), ["가나다라마바", "사아"]); // 한 낱말이 폭보다 길 때
  assert.deepEqual(w("하나\n\n둘"), ["하나", "", "둘"]);
});
