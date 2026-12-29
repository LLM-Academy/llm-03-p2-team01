// [게임방] 들어오면 바로 솜뭉치 톡톡이 뜬다. 처음 시작하면 시간 없는 연습 세 단계를 하고, 마치면 판과 남은 시간이 나온다. 연습은 건너뛸 수 있고 다음부터는 바로 시작한다. 맨 위 '뒤로'로 홈에 돌아간다
import assert from "node:assert/strict";
import { btn, ok } from "./kit.mjs";

export async function games({ a: p }) {
  await p.goto("/");
  await p.getByRole("navigation", { name: "오늘의 이야기" }).getByRole("link").filter({ hasText: "게임방" }).click();
  await p.waitForURL(/games/);
  await p.getByRole("heading", { name: "게임방" }).waitFor();
  assert.equal(await btn(p, "다른 게임 고르기").count(), 0);
  const g = p.frameLocator('iframe[title="솜뭉치 톡톡"]');
  await g.getByRole("heading", { name: "솜뭉치 톡톡" }).waitFor();
  await g.getByRole("button", { name: "시작하기" }).click();
  // 연습: 셋 맞추기, 넷 맞추기, 특수 솜뭉치 누르기
  const frame = p.frames().find((f) => f.url().includes("somtok"));
  const tap = async (n, cells) => {
    await frame.waitForFunction((n) => window.game.tut?.n === n && window.game.tut.ready, n);
    const { BX, BY, CS } = await frame.evaluate(() => window.game.geo());
    for (const [c, r] of cells) await g.locator("#c").click({ position: { x: BX + (c + 0.5) * CS, y: BY + (r + 0.5) * CS } });
  };
  await g.getByText("연습 1 / 3").waitFor();
  assert.equal(await g.locator("#hud").isVisible(), false);
  await tap(1, [[3, 1], [3, 2]]);
  await tap(2, [[2, 1], [2, 2]]);
  await tap(3, [[2, 2]]);
  await g.getByRole("button", { name: "1단계 시작하기" }).click();
  await g.locator("#hud").waitFor();
  await g.getByText(/^\d+초$/).waitFor();
  // 목표를 못 채우면 같은 단계를 다시 하고, 채우면 시간이 남아도 바로 다음 단계로 간다
  assert.equal(await frame.evaluate(() => window.game.goal), 30);
  await frame.evaluate(() => window.game.finish());
  await g.getByRole("button", { name: "1단계 다시 하기" }).click();
  const clear = () => frame.evaluate(() => {
    const goal = window.game.goal;
    while (window.game.run && window.game.st.cnt < goal) {
      const m = window.game.moves();
      if (m) window.game.swap(...m.map(([c, r]) => window.game.G[c][r]));
      window.game.step(1 / 60);
    }
  });
  await clear();
  await g.getByRole("heading", { name: "1단계 성공!" }).waitFor();
  assert.equal(await g.locator("#tip").isVisible(), false);
  assert.equal(await g.locator("#bonus").isVisible(), false);
  await g.getByRole("button", { name: "2단계 시작하기" }).click();
  assert.equal(await frame.evaluate(() => window.game.goal), 40);
  // 3단계를 깨면 결과 화면 없이 '보너스 게임!'이 뜨고 카드 뒤집기로 넘어간다. 다르면 다시 덮이고, 다 찾거나 건너뛰면 4단계로 간다
  const bonus = async () => {
    await frame.evaluate(() => { window.game.P.lv = 3; window.game.start(); });
    await clear();
    await g.getByRole("heading", { name: "보너스 게임!" }).waitFor();
    assert.equal(await g.locator("#end").isVisible(), false);
    await g.getByRole("button", { name: "다 봤어요" }).click();
    await g.getByText("카드 두 장을 눌러 보세요.").waitFor();
  };
  const cards = () => frame.evaluate(() => window.game.mem.cards.map((c) => c.k));
  const up = () => frame.evaluate(() => window.game.mem.cards.filter((c) => c.up).length);
  const flip = (i) => g.locator("#mg button").nth(i).click();
  await bonus();
  assert.equal(await up(), 0);
  const ks = await cards();
  await flip(0);
  await flip(ks.findIndex((k) => k !== ks[0]));
  await g.getByText("서로 달라요.").waitFor();
  await g.getByText("카드 두 장을 눌러 보세요.").waitFor();
  assert.equal(await up(), 0);
  for (const k of new Set(ks)) for (const [i, v] of ks.entries()) if (v === k) await flip(i);
  await g.getByText("다 찾았어요!").waitFor();
  await g.getByRole("button", { name: "4단계 시작하기" }).click();
  await g.locator("#hud").waitFor();
  await bonus();
  await g.getByRole("button", { name: "건너뛰기" }).click();
  await g.locator("#hud").waitFor();
  // 처음 하는 사람은 연습을 건너뛸 수 있고, 다시 들어오면 바로 시작한다
  await frame.evaluate(() => localStorage.removeItem("somtok-1"));
  await p.reload();
  assert.equal(await g.getByRole("button", { name: "연습하기" }).count(), 0);
  await g.getByRole("button", { name: "시작하기" }).click();
  await g.getByRole("button", { name: "건너뛰기" }).click();
  await g.getByText(/^\d+초$/).waitFor();
  await p.reload();
  await g.getByRole("button", { name: "시작하기" }).click();
  await g.getByText(/^\d+초$/).waitFor();
  await p.locator("header").getByText("뒤로").click();
  await p.waitForURL((u) => u.pathname === "/");
  ok("게임방 열기, 연습, 단계 넘어가기, 카드 뒤집기 보너스, 건너뛰기, 시작, 뒤로");
}
