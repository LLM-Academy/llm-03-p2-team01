import assert from "node:assert/strict";
import { test } from "node:test";
import { fold } from "../lib/fold.ts";

test("세 문장이 넘는 이야기만 접고, 마침표 없이 길게 말한 글도 접는다", () => {
  assert.equal(fold("하나예요. 둘이에요! 셋이에요?"), null);
  assert.equal(fold("하나예요. 둘이에요! 셋이에요? 넷이에요."), "하나예요. 둘이에요! 셋이에요?");
  assert.equal(fold("첫 줄\n둘째 줄\n셋째 줄\n넷째 줄"), "첫 줄\n둘째 줄\n셋째 줄");
  assert.equal(fold("3.5킬로를 걸었어요."), null); // 숫자의 점은 문장이 아니다
  const said = "오늘은 바닷가를 걸었어요 ".repeat(20);
  const short = fold(said)!;
  assert.ok(short.length <= 151 && short.endsWith("…") && said.startsWith(short.slice(0, -1)));
});
