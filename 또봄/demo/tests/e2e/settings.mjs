// [설정] 자녀 안부 알림, 운영자 화면
import assert from "node:assert/strict";
import { btn, shot, ok } from "./kit.mjs";

export async function care({ a }) {
  await a.goto("/");
  await a.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link", { name: "설정" }).click();
  // 제목은 화면에 없고, 나의 인생 이야기까지 내리지 않고 보인다
  const book = a.getByRole("link", { name: "나의 인생 이야기" });
  await book.waitFor();
  assert.ok((await a.getByRole("heading", { name: "설정", exact: true }).boundingBox()).width <= 1);
  for (const [width, height] of [[390, 844], [390, 740], [390, 664], [360, 640]]) {
    await a.setViewportSize({ width, height });
    await a.waitForTimeout(100);
    const [b, nav] = await Promise.all([book, a.getByRole("navigation", { name: "주요 메뉴" })].map((x) => x.boundingBox()));
    assert.ok(b.y + b.height <= nav.y, `${width}x${height}에서 나의 인생 이야기가 ${b.y + b.height - nav.y}px 가린다`);
  }
  await a.setViewportSize({ width: 390, height: 844 });
  await a.getByRole("link", { name: "자녀 안부 알림" }).click();
  await a.locator("#care-name").fill("큰딸");
  await a.locator("#care-phone").fill("010-0000-0000");
  await a.locator("#agree").check();
  await a.locator("#told").check();
  assert.equal(await a.locator("#book").isChecked(), false); // 인생 이야기를 보내는 것은 따로 고른다
  await a.getByText("일주일마다 큰딸에게 문자로 보내요").waitFor();
  await shot(a, "care-form");
  await btn(a, "안부 알림 켜기").click();
  await a.getByRole("heading", { name: "인생 이야기도 보낼까요?" }).waitFor();
  assert.equal(await btn(a, "인생 이야기 보내는 날로").count(), 0);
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
  // 동의하면 일주일마다 인생 이야기를 문자로 만들고, 글 화면에서도 누구에게 가는지 보인다
  await btn(a, "동의하고 보내기").click();
  await a.getByText("다음에 보내는 날").waitFor();
  await btn(a, "인생 이야기 보내는 날로").click();
  await a.getByText("큰딸에게 보낼 인생 이야기 문자").waitFor();
  await a.getByText(/박금자님이 들려주신 인생 이야기예요/).waitFor();
  await shot(a, "care-book");
  await a.getByRole("link", { name: "보낼 글 보기" }).click();
  await btn(a, "지우기·자녀에게 보여주기").click();
  await a.getByText("일주일마다 큰딸에게 보내고 있어요.").waitFor();
  await a.getByRole("link", { name: "자녀 안부 알림에서 바꾸기" }).click();
  await btn(a, "인생 이야기 그만 보내기").click();
  await btn(a, "그만 보낼게요").click();
  await btn(a, "동의하고 보내기").waitFor();
  assert.equal(await a.getByText("큰딸에게 보낼 인생 이야기 문자").count(), 0);
  ok("3걸음 → 본인 확인 → 답이 없을 때 자녀 문자, 인생 이야기를 일주일마다 보내기");
}

export async function admin({ op }) {
  await op.goto("/"); // 운영자가 홈을 열면 바로 운영 화면이 나온다
  await op.waitForURL(/\/admin$/);
  await op.getByText("40%").first().waitFor();
  await shot(op, "admin");
  await op.getByRole("link", { name: "이야기방 보기" }).click();
  await op.waitForURL(/\/memory$/);
  await op.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link", { name: "홈" }).click();
  await op.waitForURL(/\/admin$/);
  // 메뉴에는 없는 /demo에서 고를 수 있는 가상 회원은 박금자뿐이다. 정호나 운영자로는 들어갈 수 없다
  await op.goto("/demo");
  await btn(op, "박금자 화면 보기").click();
  await op.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link", { name: "설정" }).click();
  await op.getByRole("heading", { name: "설정" }).waitFor();
  assert.equal(await op.getByText("시연용").count(), 0);
  await op.goto("/demo");
  await btn(op, "박금자 (지금 보는 회원)").waitFor();
  assert.equal(await op.getByRole("button", { name: /정호|운영자/ }).count(), 0);
  for (const id of [2, 9]) assert.equal((await op.request.post("/api/demo/enter", { data: { id } })).status(), 404);
  await shot(op, "demo-tab");
  ok("운영 화면 반복 교류율 40%, 고를 수 있는 가상 회원은 한 명");
}
