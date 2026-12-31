// [게임방] 들어오면 `시작하기` 없이 바로 솜뭉치 톡톡이 시작한다. 사진 만들기는 완성할 때까지 숨겨 photo.mjs를 돌리지 않는다. 처음에는 시간 없는 연습 세 단계를 하고, 마치면 판과 남은 시간이 나온다. 연습은 건너뛸 수 있고 다음부터는 바로 시작한다. '뒤로' 버튼은 없고 아래 메뉴의 홈으로 나간다
import assert from "node:assert/strict";
import { btn, ok } from "./kit.mjs";

export async function games({ a: p }) {
  await p.goto("/");
  await p.getByRole("navigation", { name: "오늘의 이야기" }).getByRole("link").filter({ hasText: "놀이방" }).click();
  await p.waitForURL(/games/);
  assert.equal(await btn(p, "사진 만들기").count(), 0);
  assert.equal(await btn(p, "다른 게임 고르기").count(), 0);
  const g = p.frameLocator('iframe[title="솜뭉치 톡톡"]');
  // 시작하기를 누르지 않아도 바로 연습이 나온다: 셋 맞추기, 넷 맞추기, 특수 솜뭉치 누르기
  await g.getByText("연습 1 / 3").waitFor();
  assert.equal(await p.locator("header").count(), 0);
  assert.equal(await g.getByRole("button", { name: "시작하기" }).count(), 0);
  const frame = p.frames().find((f) => f.url().includes("somtok"));
  const tap = async (n, cells) => {
    await frame.waitForFunction((n) => window.game.tut?.n === n && window.game.tut.ready, n);
    const { BX, BY, CS } = await frame.evaluate(() => window.game.geo());
    for (const [c, r] of cells) await g.locator("#c").click({ position: { x: BX + (c + 0.5) * CS, y: BY + (r + 0.5) * CS } });
  };
  assert.equal(await g.locator("#hud").isVisible(), false);
  await tap(1, [[3, 1], [3, 2]]);
  await tap(2, [[2, 1], [2, 2]]);
  await tap(3, [[2, 2]]);
  await g.getByRole("button", { name: "1단계 시작하기" }).click();
  await g.locator("#hud").waitFor();
  await g.getByText(/^\d+초$/).waitFor();
  // 목표를 못 채우면 몇 단계였든 바로 순위가 뜨고 1단계부터 다시 하며, 채우면 시간이 남아도 바로 다음 단계로 간다
  assert.equal(await frame.evaluate(() => window.game.goal), 30);
  await frame.evaluate(() => { window.game.P.lv = 5; window.game.start(); window.game.finish(); });
  await g.getByRole("dialog", { name: "솜뭉치 톡톡 순위" }).waitFor();
  await g.getByText("점수를 내면 순위에 올라가요.").waitFor(); // 0점은 순위에 올리지 않는다
  assert.equal(await g.locator("#end").isVisible(), false);
  await g.getByRole("button", { name: "1단계부터 다시 하기" }).click();
  assert.equal(await g.locator("#rk").isVisible(), false);
  assert.deepEqual(await frame.evaluate(() => [window.game.P.lv, window.game.goal]), [1, 30]);
  const clear = () => frame.evaluate(() => {
    const goal = window.game.goal;
    while (window.game.run && window.game.st.cnt < goal) {
      const m = window.game.moves();
      if (m) window.game.swap(...m.map(([c, r]) => window.game.G[c][r]));
      else { const t = window.game.G.flat().find((t) => t?.sp); if (t) window.game.tap(t); } // 맞출 자리가 없으면 특수 솜뭉치를 누른다
      window.game.step(1 / 60);
    }
  });
  await clear();
  await g.getByRole("heading", { name: "1단계 성공!" }).waitFor();
  assert.equal(await g.getByRole("button", { name: /순위/ }).count(), 0); // 단계를 깬 화면에는 순위를 두지 않는다
  assert.equal(await g.locator("#rk").isVisible(), false);
  assert.equal(await g.locator("#bonus").isVisible(), false);
  await g.getByRole("button", { name: "2단계 시작하기" }).click();
  assert.equal(await frame.evaluate(() => window.game.goal), 40);
  // 깬 판의 점수도 저절로 올라가 있어, 놀이가 끝나면 내 순위가 보인다
  await frame.evaluate(() => window.game.finish());
  await g.locator("#rl .me").getByText("(나)", { exact: false }).waitFor();
  assert.ok((await g.locator("#rl li:not(.me) span").allTextContents()).every((t) => t.endsWith("(예시)"))); // 가상 점수임을 표시한다
  assert.ok((await g.locator("#rl li").count()) >= 3);
  // 친구 초대: 공유 창에 놀이방 링크를 넘기고, 닫으면 아무 말도 하지 않는다. 공유 창이 없으면 복사한다
  await frame.evaluate(() => { window.sent = []; Object.defineProperty(navigator, "share", { configurable: true, value: async (d) => { window.sent.push(d); throw new DOMException("", "AbortError"); } }); });
  const invite = g.getByRole("button", { name: "친구 초대하기" });
  await invite.click();
  const [card] = await frame.evaluate(() => window.sent);
  assert.equal(new URL(card.url).pathname, "/games");
  assert.match(card.text, /최고 점수는 [\d,]+점/);
  assert.equal(await g.locator("#rn").textContent(), "");
  await frame.evaluate(() => { Object.defineProperty(navigator, "share", { configurable: true, value: undefined }); Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (t) => { window.sent.push(t); } } }); });
  await invite.click();
  await g.getByText("초대 글을 복사했어요.", { exact: false }).waitFor();
  assert.ok((await frame.evaluate(() => window.sent[1])).endsWith("/games"));
  await g.getByRole("button", { name: "1단계부터 다시 하기" }).click();
  // 3단계를 깨면 결과 화면 없이 '보너스 게임!'이 뜨고 카드 뒤집기로 넘어간다. 다르면 다시 덮이고, 다 찾거나 건너뛰면 4단계로 간다
  const splash = async (lv) => {
    await frame.evaluate((lv) => { window.game.P.lv = lv; window.game.start(); }, lv);
    await clear();
    await g.getByRole("heading", { name: "보너스 게임!" }).waitFor();
    assert.equal(await g.locator("#end").isVisible(), false);
  };
  const bonus = async () => {
    await splash(3);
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
  // 6단계를 깨면 번쩍 찾기로 넘어간다. 둘 다 맞히면 보여주는 시간이 짧아지고 틀리면 길어진다. 세 번 하거나 건너뛰면 7단계로 간다
  const flash = async () => {
    await splash(6);
    await g.getByRole("button", { name: "보여 주세요" }).waitFor();
  };
  const fl = () => frame.evaluate(() => { const { k, at, ms, three, win } = window.game.fl; return { k, at, ms, three, win }; });
  await flash();
  await g.getByRole("button", { name: "보여 주세요" }).click();
  for (let n = 1; n <= 3; n++) {
    await g.getByText("누가 있었나요?").waitFor();
    const q = await fl();
    await g.locator("#fg button").nth(q.three.indexOf(q.k)).click();
    await g.getByText("병아리는 어디 있었나요?").waitFor();
    await p.waitForTimeout(450);
    const right = n > 1;
    await g.locator("#fg button").nth(right ? q.at : [0, 1].find((i) => i !== q.at)).click();
    await g.getByText(n === 3 ? "3번 중 2번 맞혔어요!" : right ? "맞았어요!" : "하나 맞았어요!", { exact: false }).waitFor();
    const { ms } = await fl();
    assert.ok(right ? ms < q.ms : ms > q.ms);
    if (n < 3) await g.getByRole("button", { name: "다음 문제" }).click();
  }
  await g.getByRole("button", { name: "7단계 시작하기" }).click();
  await g.locator("#hud").waitFor();
  assert.equal(await frame.evaluate(() => window.game.P.lv), 7);
  await flash();
  await g.getByRole("button", { name: "보여 주세요" }).click();
  await g.locator("#fc").getByRole("button", { name: "건너뛰기" }).click();
  await g.locator("#hud").waitFor();
  assert.equal(await frame.evaluate(() => window.game.P.lv), 7);
  // 9단계를 깨면 다음은 누구가 나온다. 규칙이 이어지는 동물이 정답이고, 틀리면 그 답만 막고 다시 고른다. 세 문제를 마치면 10단계로 간다
  await splash(9);
  for (let n = 1; n <= 3; n++) {
    await g.getByText(`문제 ${n} / 3`).waitFor();
    const q = await frame.evaluate(() => { const { k, u, row } = window.game.fl; return { k, u, row }; });
    assert.deepEqual([...q.row, q.k], [...q.row, q.k].map((_, i) => q.u[i % q.u.length]));
    const name = ["토끼", "곰", "병아리", "개구리", "펭귄", "고양이"][q.k];
    const answers = g.locator("#fg .pick button");
    const texts = await answers.allTextContents();
    assert.equal(new Set(texts).size, 3);
    const wrong = answers.nth(texts.findIndex((t) => t !== name));
    await wrong.click();
    await g.getByText("처음부터 차례로 볼까요?").waitFor();
    assert.equal(await wrong.isDisabled(), true);
    await answers.nth(texts.indexOf(name)).click();
    if (n < 3) await g.getByRole("button", { name: "다음 문제" }).click();
  }
  await g.getByText("다 맞혔어요!").waitFor();
  await g.getByRole("button", { name: "10단계 시작하기" }).click();
  await g.locator("#hud").waitFor();
  await splash(9);
  await g.locator("#fc").getByRole("button", { name: "건너뛰기" }).click();
  await g.locator("#hud").waitFor();
  // 처음 하는 사람은 연습을 건너뛸 수 있고, 다시 들어오면 바로 시작한다
  await frame.evaluate(() => localStorage.removeItem("somtok-1"));
  await p.reload();
  assert.equal(await g.getByRole("button", { name: "연습하기" }).count(), 0);
  await g.getByRole("button", { name: "건너뛰기" }).click();
  await g.getByText(/^\d+초$/).waitFor();
  await p.reload();
  await g.getByText(/^\d+초$/).waitFor();
  assert.equal(await g.getByText("연습 1 / 3").isVisible(), false);
  await p.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link", { name: "홈" }).click();
  await p.waitForURL((u) => u.pathname === "/");
  ok("게임방 열기, 연습, 단계 넘어가기, 카드 뒤집기·번쩍 찾기·다음은 누구 보너스, 건너뛰기, 시작, 홈으로 나가기");
}
