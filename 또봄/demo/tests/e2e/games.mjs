// [게임방] 들어오면 솜뭉치 톡톡과 사진 만들기 중 하나를 고른다. 솜뭉치 톡톡은 처음 시작하면 시간 없는 연습 세 단계를 하고, 마치면 판과 남은 시간이 나온다. 연습은 건너뛸 수 있고 다음부터는 바로 시작한다. 맨 위 '뒤로'로 고르는 화면에, 한 번 더 누르면 홈에 돌아간다
import assert from "node:assert/strict";
import { btn, ok } from "./kit.mjs";
import { photo } from "./photo.mjs";

export async function games({ a: p }) {
  await p.goto("/");
  await p.getByRole("navigation", { name: "오늘의 이야기" }).getByRole("link").filter({ hasText: "놀이방" }).click();
  await p.waitForURL(/games/);
  await p.getByRole("heading", { name: "놀이방" }).waitFor();
  assert.equal(await btn(p, "다른 게임 고르기").count(), 0);
  const back = p.locator("header").getByText("뒤로");
  const play = () => btn(p, "솜뭉치 톡톡").click();
  await photo(p);
  await play();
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
  // 처음 하는 사람은 연습을 건너뛸 수 있고, 다시 들어오면 바로 시작한다
  await frame.evaluate(() => localStorage.removeItem("somtok-1"));
  await p.reload();
  await play();
  assert.equal(await g.getByRole("button", { name: "연습하기" }).count(), 0);
  await g.getByRole("button", { name: "시작하기" }).click();
  await g.getByRole("button", { name: "건너뛰기" }).click();
  await g.getByText(/^\d+초$/).waitFor();
  await p.reload();
  await play();
  await g.getByRole("button", { name: "시작하기" }).click();
  await g.getByText(/^\d+초$/).waitFor();
  await back.click();
  await p.getByRole("heading", { name: "놀이방" }).waitFor();
  assert.equal(new URL(p.url()).pathname, "/games");
  await back.click();
  await p.waitForURL((u) => u.pathname === "/");
  ok("게임방 열기, 연습, 단계 넘어가기, 건너뛰기, 시작, 뒤로");
}
