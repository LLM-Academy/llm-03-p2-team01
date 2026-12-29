// [게임방] 놀이방에서 게임하기와 그림 만들기를 고른다. 게임하기를 누르면 바로 솜뭉치 톡톡이 뜬다. 처음 시작하면 시간 없는 연습 세 단계를 하고, 마치면 판과 남은 시간이 나온다. 연습은 건너뛸 수 있고 다음부터는 바로 시작한다. 맨 위 '뒤로'로 놀이방에 돌아간다
import assert from "node:assert/strict";
import { btn, ok, open, shot } from "./kit.mjs";

export async function games({ a: p }) {
  await p.goto("/");
  await p.getByRole("navigation", { name: "오늘의 이야기" }).getByRole("link").filter({ hasText: "놀이방" }).click();
  await p.waitForURL(/games$/);
  await p.getByRole("heading", { name: "놀이방" }).waitFor();
  assert.ok(await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight), "놀이방의 두 칸은 내리지 않아도 보여야 한다");
  await shot(p, "play");
  await p.getByRole("link", { name: /게임하기/ }).click();
  await p.waitForURL(/games\/somtok$/);
  assert.equal(await btn(p, "다른 게임 고르기").count(), 0);
  const g = p.frameLocator('iframe[title="솜뭉치 톡톡"]');
  await g.getByRole("heading", { name: "솜뭉치 톡톡" }).waitFor();
  await g.getByRole("button", { name: "시작하기" }).click();
  // 연습: 셋 맞추기, 넷 맞추기, 특수 솜뭉치 누르기
  const frame = p.frames().find((f) => f.url().includes("somtok.html"));
  const tap = async (n, cells) => {
    await frame.waitForFunction((n) => window.game.tut?.n === n && window.game.tut.ready, n);
    const { BX, BY, CS } = await frame.evaluate(() => window.game.geo());
    for (const [c, r] of cells) await g.locator("#c").click({ position: { x: BX + (c + 0.5) * CS, y: BY + (r + 0.5) * CS } });
  };
  await g.getByText("연습 1 / 3").waitFor();
  assert.equal(await g.locator("#hud").isVisible(), false);
  await tap(1, [[4, 3], [4, 4]]);
  await tap(2, [[3, 3], [3, 4]]);
  await tap(3, [[3, 4]]);
  await g.getByRole("button", { name: "1단계 시작하기" }).click();
  await g.locator("#hud").waitFor();
  await g.getByText(/^\d+초$/).waitFor();
  // 목표를 못 채우면 같은 단계를 다시 하고, 채우면 시간이 남아도 바로 다음 단계로 간다
  assert.equal(await frame.evaluate(() => window.game.goal), 30);
  await frame.evaluate(() => window.game.finish());
  await g.getByRole("button", { name: "1단계 다시 하기" }).click();
  await frame.evaluate(() => {
    while (window.game.st.cnt < 30) {
      const m = window.game.moves();
      if (m) window.game.swap(...m.map(([c, r]) => window.game.G[c][r]));
      window.game.step(1 / 60);
    }
  });
  await g.getByRole("heading", { name: "1단계 성공!" }).waitFor();
  assert.equal(await g.locator("#tip").isVisible(), false);
  await g.getByRole("button", { name: "2단계 시작하기" }).click();
  assert.equal(await frame.evaluate(() => window.game.goal), 40);
  // 다시 들어오면 바로 시작하고, 연습하기로 다시 하거나 건너뛸 수 있다
  await p.reload();
  await g.getByRole("button", { name: "연습하기" }).click();
  await g.getByRole("button", { name: "건너뛰기" }).click();
  await g.getByText(/^\d+초$/).waitFor();
  await p.reload();
  await g.getByRole("button", { name: "시작하기" }).click();
  await g.getByText(/^\d+초$/).waitFor();
  await p.locator("header").getByText("뒤로").click();
  await p.waitForURL((u) => u.pathname === "/games");
  ok("게임방 열기, 연습, 단계 넘어가기, 건너뛰기, 시작, 뒤로");
}

// 그림 만들기: 배경을 고르고 글을 넣어 그림 한 장을 만든다. 저장하거나 이야기방에 올린다. 단계마다 화면을 내리지 않는다
export async function card() {
  const p = await open(1);
  const fits = async (what) => {
    for (const height of [740, 844]) {
      await p.setViewportSize({ width: 390, height });
      const over = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      assert.ok(over <= 0, `${what}: 높이 ${height}에서 ${over}px 넘침`);
    }
  };
  await p.goto("/games");
  await p.getByRole("link", { name: /그림 만들기/ }).click();
  await p.waitForURL(/games\/card$/);
  await btn(p, "보름달").waitFor();
  await fits("배경");
  await shot(p, "card-1");
  await btn(p, "붉은 꽃").click();
  // 확인 버튼은 쓰기 전부터 쓰는 칸 바로 밑에 있다
  const [box, done] = await Promise.all([p.getByRole("textbox"), btn(p, "그림 완성하기")].map((x) => x.boundingBox()));
  assert.ok(done.y >= box.y + box.height && done.y + done.height < 500);
  await btn(p, "그림 완성하기").click();
  await p.getByText("넣을 글을 먼저 써 주세요.").waitFor();
  await btn(p, "늘 건강하세요").click();
  assert.equal(await p.getByRole("textbox").inputValue(), "늘 건강하세요");
  await fits("글");
  await shot(p, "card-2");
  await btn(p, "그림 완성하기").click();
  const picture = p.getByRole("img", { name: "붉은 꽃 배경에 “늘 건강하세요”라고 쓴 그림" });
  await picture.waitFor();
  assert.deepEqual(await picture.evaluate(async (e) => { await e.decode(); return [e.naturalWidth, e.naturalHeight]; }), [900, 1200]);
  await fits("완성");
  await shot(p, "card-3");
  // 글자 색을 바꾸면 그림이 달라진다
  const before = await picture.getAttribute("src");
  await btn(p, "노란 글자").click();
  await p.waitForFunction((src) => document.querySelector("main img").src !== src, before);
  const [file] = await Promise.all([p.waitForEvent("download"), p.getByRole("link", { name: "휴대폰에 저장" }).click()]);
  assert.equal(file.suggestedFilename().normalize("NFC"), "또봄-그림.jpg");
  // 뒤로 가면 쓴 글이 남아 있다
  await p.locator("header").getByText("뒤로").click();
  assert.equal(await p.getByRole("textbox").inputValue(), "늘 건강하세요");
  await p.getByRole("textbox").fill("몸에 좋은 피자 열 판\n무료로 쏩니다\n1. 얼굴피자\n2. 어깨피자\n3. 가슴피자\n4. 허리피자\n5. 팔다리피자\n6. 주름살피자\n7. 웃음꽃피자");
  await btn(p, "그림 완성하기").click();
  await btn(p, "이야기방에 올리기").waitFor();
  await shot(p, "card-long");
  await btn(p, "이야기방에 올리기").click();
  await p.getByRole("link", { name: "이야기방 가기" }).click();
  await p.waitForURL(/memory$/);
  await p.getByRole("article").filter({ hasText: "웃음꽃피자" }).locator("img").first().waitFor();
  // 손님도 만들고 저장할 수 있지만, 올리기는 본인 확인을 마친 회원만 한다
  const g = await open(0);
  await g.goto("/games/card");
  await btn(g, "벚꽃").click();
  await btn(g, "좋은 아침이에요").click();
  await btn(g, "그림 완성하기").click();
  await g.getByRole("link", { name: "휴대폰에 저장" }).waitFor();
  assert.equal(await btn(g, "이야기방에 올리기").count(), 0);
  await Promise.all([p, g].map((x) => x.context().close()));
  ok("그림 만들기: 배경, 글, 글자 색, 저장, 이야기방에 올리기, 손님");
}
