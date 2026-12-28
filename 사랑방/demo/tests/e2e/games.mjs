// [게임방] 들어오면 바로 솜뭉치 톡톡이 뜨고, 시작하면 판과 남은 시간이 나온다. 맨 위 '뒤로'로 홈에 돌아간다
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
  await g.locator("#hud").waitFor();
  await g.getByText(/^\d+초$/).waitFor();
  await p.locator("header").getByText("뒤로").click();
  await p.waitForURL((u) => u.pathname === "/");
  ok("게임방 열기, 시작, 뒤로");
}
