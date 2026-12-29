// [봄이와이야기하기]
import assert from "node:assert/strict";
import { open, btn, shot, listen, ok, ai } from "./kit.mjs";

export async function buddy() {
  const g = await open(3);
  await listen(g, ["오늘 시장에 다녀왔어요"]);
  await g.addInitScript(() => { window.read = []; speechSynthesis.speak = (u) => window.read.push(u.text); });
  const talk = async (said) => {
    await g.evaluate((t) => window.say.push(t), said);
    await btn(g, "눌러서 말하기").click();
    await g.getByText(said, { exact: true }).waitFor();
    await btn(g, "다 말했어요").click();
  };
  await g.goto("/");
  await g.getByRole("link", { name: /봄이와 이야기하기/ }).click();
  await g.getByText("봄이는 사람이 아니라 AI예요.").waitFor();
  // 들어가면 누르지 않아도 소리로 먼저 인사한다. 말하기 버튼은 내리지 않아도 보인다
  await g.waitForFunction(() => window.read.at(-1) === "반가워요, 봄이예요! 오늘은 어떻게 지내셨어요?");
  for (const height of [844, 660]) {
    await g.setViewportSize({ width: 390, height });
    const [say, bar] = await Promise.all([btn(g, "눌러서 말하기"), g.getByRole("navigation", { name: "주요 메뉴" })].map((x) => x.boundingBox()));
    assert.ok(say.y >= 0 && say.y + say.height <= bar.y, `${height}px 화면에서 말하기 버튼이 가린다`);
    const hi = await g.getByText("오늘은 어떻게 지내셨어요?").boundingBox();
    assert.ok(hi.y + hi.height <= say.y, `${height}px 화면에서 첫인사가 가린다`);
  }
  await g.setViewportSize({ width: 390, height: 844 });
  // 듣기와 말하기 말고는 누를 것도 쓸 것도 없다
  assert.deepEqual((await g.locator("main button, main a, main textarea").allTextContents()), ["듣기", "눌러서 말하기"]);
  await shot(g, "buddy");
  assert.equal((await g.request.post("/api/ai/buddy", { data: { lines: [{ me: true, text: "안녕" }] } })).status(), 403);
  await btn(g, "눌러서 말하기").click();
  await g.getByText("AI 회사(미국 구글)").waitFor();
  await g.getByText("브라우저 회사의 서버로").waitFor();
  await shot(g, "buddy-consent");
  assert.equal(ai.talks.length, 0);
  await btn(g, "동의하고 이야기하기").click();
  await g.getByText("오늘 시장에 다녀왔어요").waitFor();
  await btn(g, "다 말했어요").click();
  await g.getByText("봄이가 생각하고 있어요").waitFor();
  await g.getByText("조금 더 들려주시겠어요?").waitFor();
  await talk("두부를 샀지요.");
  await g.getByText("두부를 샀지요. 그러셨군요.").waitFor();
  assert.equal(await g.getByText("오늘 시장에 다녀왔어요").count(), 0); // 가장 최근에 주고받은 말만 보인다
  assert.deepEqual(ai.talks.at(-1).contents.map((m) => m.role), ["user", "model", "user"]);
  assert.equal(await g.evaluate(() => window.read.at(-1)), "두부를 샀지요. 그러셨군요. 조금 더 들려주시겠어요?"); // 대답을 소리로 읽는다
  await shot(g, "buddy-talk");
  // '다 말했어요'를 누르지 않아도 6초 조용하면 대답한다. 그 전에는 끊지 않는다
  await g.evaluate(() => window.say.push("국을 끓였어요."));
  await btn(g, "눌러서 말하기").click();
  await g.getByText("국을 끓였어요.", { exact: true }).waitFor();
  const [end, nav] = await Promise.all([btn(g, "다 말했어요"), g.getByRole("navigation", { name: "주요 메뉴" })].map((x) => x.boundingBox()));
  assert.ok(end.y + end.height <= nav.y, "듣는 칸의 버튼이 하단 메뉴에 가리지 않아야 한다");
  await g.getByText("지금 말씀하세요").waitFor();
  await g.waitForTimeout(4500);
  assert.equal(await btn(g, "다 말했어요").count(), 1);
  await g.getByText("국을 끓였어요. 그러셨군요.").waitFor();
  // 잘못 알아들은 마지막 말은 다시 말하면 그 대답과 함께 바뀐다
  assert.equal(await g.getByRole("button", { name: "다시 말하기" }).count(), 1);
  await shot(g, "buddy-redo");
  await g.evaluate(() => window.say.push("죽을 끓였어요."));
  await btn(g, "다시 말하기").click();
  await g.getByText("죽을 끓였어요.", { exact: true }).waitFor();
  await btn(g, "다 말했어요").click();
  await g.getByText("죽을 끓였어요. 그러셨군요.").waitFor();
  assert.equal(await g.getByText("국을 끓였어요.").count(), 0);
  assert.equal(ai.talks.at(-1).contents.at(-1).parts[0].text, "죽을 끓였어요.");
  // 긴 말씀은 잘렸다고 알린다
  await g.evaluate(() => window.say.push("가".repeat(490)));
  await btn(g, "눌러서 말하기").click(); // 480자가 넘으면 스스로 마친다
  await g.getByText("여기까지만 전했어요").waitFor();
  // AI가 안 될 때는 지어낸 대답 없이 알리고, 급한 말씀에는 도움 전화를 보여준다
  ai.asleep = true;
  await talk("살기 싫어요");
  await g.getByText("봄이가 쉬고 있어요").waitFor();
  assert.equal(await g.getByRole("link", { name: "109에 전화하기" }).getAttribute("href"), "tel:109");
  await shot(g, "buddy-help");
  ai.asleep = false;
  await btn(g, "다시 물어보기").click();
  await g.getByText("살기 싫어요 그러셨군요.").waitFor();
  // 몸도 급하면 119가 109보다 먼저 나온다
  await talk("죽고 싶고 숨도 못 쉬겠어");
  await g.getByRole("link", { name: "119에 전화하기" }).waitFor();
  assert.deepEqual(await g.locator("a[href^='tel:']").evaluateAll((a) => a.map((x) => x.getAttribute("href"))), ["tel:119", "tel:109"]);
  await shot(g, "buddy-both");
  await g.reload();
  await g.getByText("오늘은 어떻게 지내셨어요?").waitFor();
  assert.equal(await g.getByText("두부를 샀지요.").count(), 0); // 남기지 않는다
  ok("AI 캐릭터와 동의 후 말로 대화, 안 될 때 안내, 도움 전화");
}
