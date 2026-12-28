// [설정] 자녀 안부 알림, 운영자 화면
import assert from "node:assert/strict";
import { btn, shot, ok } from "./kit.mjs";

export async function care({ a }) {
  await a.goto("/");
  await a.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link", { name: "설정" }).click();
  await a.getByRole("link", { name: "자녀 연락처 등록" }).click();
  await a.locator("#care-name").fill("큰딸");
  await a.locator("#care-phone").fill("010-0000-0000");
  await a.locator("#agree").check();
  await a.locator("#told").check();
  await btn(a, "안부 알림 켜기").click();
  await btn(a, "오늘 3걸음으로").click();
  await a.getByText("오늘 걸음: 3보").waitFor();
  await btn(a, "저녁 8시로").click();
  await btn(a, "네, 괜찮아요").waitFor();
  await a.goto("/");
  await a.getByText("박금자 님, 오늘 괜찮으세요?").waitFor();
  await shot(a, "care-ask");
  await a.goto("/care");
  await btn(a, "답 없이 밤 10시로").click();
  await a.getByText("큰딸에게 보낼 문자").waitFor();
  await shot(a, "care-sent");
  ok("3걸음 → 본인 확인 → 답이 없을 때 자녀 문자");
}

export async function admin({ op }) {
  // 메뉴에는 없는 /demo에서 운영자로 바꿨다가 돌아올 수 있는지 확인
  await op.goto("/demo");
  await btn(op, "박금자 화면 보기").click();
  await op.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link", { name: "설정" }).click();
  await op.getByRole("heading", { name: "설정" }).waitFor();
  assert.equal(await op.getByText("시연용").count(), 0);
  await op.goto("/demo");
  await op.getByRole("heading", { name: "시연용 가상 데이터" }).waitFor();
  await shot(op, "demo-tab");
  await btn(op, "사랑방 운영자 화면 보기").click();
  await op.waitForURL(/admin/);
  await op.getByText("40%").first().waitFor();
  await shot(op, "admin");
  await btn(op, "승인하기").click();
  await op.getByText("화분에게 불러 주는 노래").waitFor({ state: "detached" });
  ok("운영 화면 반복 교류율 40%, 작품 승인");
}
