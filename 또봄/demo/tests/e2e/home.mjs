// [홈] 첫 화면, 사기 조심
import assert from "node:assert/strict";
import path from "node:path";
import { open, btn, shot, shots, ok } from "./kit.mjs";

export async function home({ a }) {
  await a.goto("/");
  await a.getByRole("region", { name: "사기 조심" }).waitFor();
  assert.equal(await a.getByText("복지 소식").count(), 0); // 편지함의 알리미가 전한다
  await a.evaluate(() => document.fonts.ready);
  assert.deepEqual(await a.evaluate(() => [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.weight).sort()), ["400", "700", "800"], "나눔스퀘어 세 굵기");
  await shot(a, "home");
  assert.deepEqual((await a.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link").allTextContents()).map((t) => t.replace(/\d.*/, "")), ["홈", "친구", "편지함", "설정"]);
  await a.locator("header").getByRole("link", { name: /내 소식/ }).waitFor();
  assert.equal(await a.getByText("시연용").count(), 0);
  const four = a.getByRole("navigation", { name: "오늘의 이야기" }).getByRole("link");
  assert.deepEqual(await four.allTextContents(), ["봄이와 이야기하기심심할 때 AI 말동무", "새 이웃 만나기사진 보며 친구 찾기", "이야기방", "놀이방"]);
  const tabs = await Promise.all((await four.all()).map((t) => t.boundingBox()));
  const wide = tabs.splice(0, 2); // 위의 두 칸은 두 칸 너비
  assert.ok(wide[0].y + wide[0].height < wide[1].y && wide[1].y + wide[1].height < tabs[0].y && wide.every((t) => t.x === tabs[0].x && Math.abs(t.width - (tabs[1].x + tabs[1].width - tabs[0].x)) < 2), "위의 두 칸은 한 줄에 하나씩 넓어야 한다");
  assert.ok(tabs[0].y === tabs[1].y && tabs[0].x < tabs[1].x && Math.abs(tabs[0].width - tabs[1].width) < 3, "마지막 줄은 두 칸이어야 한다");
  const strip = await a.getByRole("region", { name: "사기 조심" }).boundingBox();
  const menu = await a.getByRole("navigation", { name: "주요 메뉴" }).boundingBox();
  const spare = menu.y - tabs[1].y - tabs[1].height;
  assert.ok(spare >= 0 && spare <= 24 && strip.y >= menu.y, `네 칸이 첫 화면을 채워야 한다 (남는 높이 ${spare}px)`);
  assert.ok(tabs[1].y + tabs[1].height < strip.y, "탭, 사기 조심 순서여야 한다");
  // 낮은 화면에서도 네 칸이 첫 화면에 모두 보인다
  for (const height of [740, 660]) {
    await a.setViewportSize({ width: 390, height });
    const [end, nav] = await Promise.all([four.last(), a.getByRole("navigation", { name: "주요 메뉴" })].map((x) => x.boundingBox()));
    assert.ok(end.y + end.height <= nav.y, `${height}px 화면에서 네 칸이 잘린다`);
    if (shots) await a.screenshot({ path: path.join(shots, `home-${height}.png`) });
  }
  // 좁은 휴대전화에서도 알림이 한 줄에 들어가고 네 칸이 모두 보인다
  await a.setViewportSize({ width: 320, height: 700 });
  const [low, bar] = await Promise.all([four.last(), a.getByRole("navigation", { name: "주요 메뉴" })].map((x) => x.boundingBox()));
  assert.ok(low.y + low.height <= bar.y + 1, "320px에서 네 칸이 첫 화면에 들어가야 한다");
  await a.setViewportSize({ width: 390, height: 844 });
  assert.equal(await a.getByRole("button", { name: /말로 쓰기|직접 작성/ }).count(), 0);
  // 고민방은 없어졌다
  assert.equal((await a.goto("/lounge")).status(), 404);
  ok("홈 첫 화면의 순서와 크기");
}

export async function news() {
  const d = await open(5);
  await d.goto("/");
  const t = await d.context().newPage();
  await t.clock.install();
  await t.goto("/");
  const strip = t.getByRole("region", { name: "사기 조심" });
  await strip.getByText("자녀인 척").waitFor();
  await t.evaluate(() => document.fonts.ready);
  const { height } = await strip.boundingBox();
  await t.clock.runFor(7100);
  await strip.getByText("검찰인 척").waitFor();
  assert.equal(await strip.getByText("자녀인 척").isVisible(), false);
  assert.equal((await strip.boundingBox()).height, height, "내용이 바뀌어도 높이가 그대로여야 한다");
  await btn(t, "멈추기").click();
  await t.clock.runFor(20_000);
  assert.equal(await strip.getByText("검찰인 척").isVisible(), true);
  await strip.getByRole("link").click();
  await t.getByRole("link", { name: "경찰 112" }).waitFor();
  assert.equal(await t.getByRole("article").count(), 10);
  await shot(t, "scam");
  await t.close();
  await popup(d);
  assert.equal(await d.getByRole("link", { name: /안부 알림|자녀 연락처/ }).count(), 0);
  ok("사기 조심");
}

// 홈에 들어올 때마다 뜨는 팝업. '확인'은 이번만, '오늘 하루 보지 않음'은 그날 하루 닫는다
async function popup(d) {
  const p = await d.context().newPage();
  const box = p.getByRole("dialog", { name: /사기 조심/ });
  const menu = p.getByRole("navigation", { name: "주요 메뉴" });
  const again = async () => {
    await menu.getByRole("link", { name: "설정" }).click();
    await p.waitForURL(/settings/);
    await menu.getByRole("link", { name: "홈" }).click();
    await p.getByRole("region", { name: "사기 조심" }).waitFor();
  };
  await p.clock.install({ time: new Date("2027-01-04T10:00:00+09:00") });
  await p.goto("/scam");
  await p.getByRole("article").first().waitFor();
  const kinds = await p.getByRole("article").getByRole("heading").allTextContents();
  await p.evaluate(() => localStorage.setItem("ttobom-scam-closed", "2020-01-01"));
  await p.goto("/");
  await box.waitFor();
  const kind = async () => (await box.locator("#scam-kind").textContent()).replace("사기 조심 · ", "");
  const first = await kind();
  await p.evaluate(() => document.fonts.ready);
  await shot(p, "scam-popup");
  await p.setViewportSize({ width: 320, height: 700 });
  assert.ok(await box.evaluate((e) => e.scrollWidth <= e.clientWidth && [...e.querySelectorAll("button")].every((b) => b.getBoundingClientRect().height >= 48)), "320px에서 팝업이 넘치거나 버튼이 48px보다 작다");
  await shot(p, "scam-popup-320");
  await p.setViewportSize({ width: 390, height: 844 });
  // 확인: 닫히지만 홈에 다시 오면 같은 내용이 또 뜬다
  await box.getByRole("button", { name: "확인" }).click();
  await box.waitFor({ state: "detached" });
  await again();
  await box.waitFor();
  assert.equal(await kind(), first);
  // 휴대폰 뒤로 가기는 홈을 떠나지 않고 팝업만 닫는다
  await p.evaluate(() => history.back());
  await box.waitFor({ state: "detached" });
  assert.equal(new URL(p.url()).pathname, "/");
  // 오늘 하루 보지 않음: 그날은 다시 뜨지 않고, 다음 날 다음 내용으로 뜬다
  await again();
  await box.getByRole("button", { name: "오늘 하루 보지 않음" }).click();
  await box.waitFor({ state: "detached" });
  await again();
  assert.equal(await box.count(), 0);
  await p.reload();
  await p.getByRole("region", { name: "사기 조심" }).waitFor();
  assert.equal(await box.count(), 0);
  await p.clock.setSystemTime(new Date("2027-01-05T00:01:00+09:00"));
  await again();
  await box.waitFor();
  assert.equal(await kind(), kinds[(kinds.indexOf(first) + 1) % kinds.length]);
  await p.close();
  ok("사기 조심 팝업");
}
