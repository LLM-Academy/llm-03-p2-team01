// [친구] 받은 요청 수락, 친구 요청 보내기
import assert from "node:assert/strict";
import { open, btn, shot, ok } from "./kit.mjs";

// 두 회원이 친구가 된 편지함 주소를 s.box에 남긴다
export async function friends(s) {
  const { a, b } = s;
  await a.goto("/inbox");
  await a.getByText("2,140걸음").waitFor();
  assert.equal(await a.getByText("친구가 되고 싶어 해요").count(), 0);
  await shot(a, "inbox");
  // Android 앱이 넘긴 걸음은 이 기기에만 두고 가상 걸음 대신 보여준다. 주소에는 남기지 않는다
  const day = (ago) => new Date(Date.now() + 9 * 3_600_000 - ago * 86_400_000).toISOString().slice(0, 10);
  const asked = [];
  const note = (r) => asked.push(r.url() + (r.postData() ?? ""));
  a.on("request", note);
  await a.goto(`/steps.html#${day(1)}=4120&${day(0)}=3456&at=${Date.now()}&since=${day(5)}&to=inbox`);
  await a.getByText("3,456걸음").waitFor();
  await a.getByText("어제 4,120걸음").waitFor();
  await a.getByRole("link", { name: "걸음 다시 보기" }).waitFor();
  assert.equal(await a.getByText("시연용 가상 걸음 수예요.").count(), 0);
  assert.ok(a.url().endsWith("/inbox"));
  assert.ok(!asked.some((x) => x.split("#")[0].includes("3456")), "걸음을 서버로 보내지 않는다");
  a.off("request", note);
  await shot(a, "inbox-phone-steps");
  await a.goto("/steps.html#to=inbox"); // 걸음을 못 읽으면 가상 걸음으로 돌아간다
  await a.getByText("2,140걸음").waitFor();
  await a.goto("/friends");
  await a.locator("[aria-controls=finder]").filter({ hasText: /친구 요청.*1개/ }).waitFor();
  assert.equal(await a.getByText("말순 님이 친구가 되고 싶어 해요").isVisible(), false);
  // 제목은 '친구' 하나다
  assert.deepEqual(await a.getByRole("heading", { name: /^(내 )?친구$/ }).allTextContents(), ["친구"]);
  assert.ok((await a.getByRole("heading", { name: "친구", exact: true }).boundingBox()).width <= 1, "제목은 읽어 주는 기능에만 남긴다");
  await shot(a, "friends-folded");
  await a.locator("[aria-controls=finder]").click();
  await shot(a, "friends-open");
  // 요청을 보낸 이웃의 얼굴이 이름 옆에 보인다
  const face = await a.locator("#finder article").first().locator("img, svg").first().boundingBox();
  assert.ok(face.width >= 96 && face.height >= 96, "요청한 이웃의 사진");
  assert.deepEqual(await a.locator("#finder article button").allTextContents(), ["친구 할래요", "다음에요"]);
  await btn(a, "친구 할래요").click();
  await a.getByText("말순 님과 친구가 됐어요.").waitFor();
  assert.equal(new URL(a.url()).pathname, "/friends"); // 수락해도 편지함으로 넘어가지 않는다
  // 친구 요청 상자와 목록 사이에 친구 수가 있다. 방금 된 친구도 바로 세고, 목록은 늘 가나다순이다
  const list = a.getByRole("region", { name: "친구 목록" });
  await list.getByRole("listitem").filter({ hasText: "말순 님" }).waitFor();
  const names = await list.locator("li b").allTextContents();
  assert.ok(names.length > 1);
  assert.deepEqual(names, [...names].sort((x, y) => x.localeCompare(y, "ko")));
  const total = await list.getByText(`친구 ${names.length}명`, { exact: true }).boundingBox();
  assert.ok(total.y > (await a.locator("main").getByText("친구 요청", { exact: true }).boundingBox()).y && total.y < (await list.getByRole("listitem").first().boundingBox()).y, "친구 수 자리");
  await shot(a, "friends-name");
  ok("박금자 혼자서 받은 친구 요청 수락, 친구 수와 가나다순 목록");

  // 친구가 없는 새 회원에게도 0명이라고 보인다
  const n = await open(0);
  assert.equal((await n.request.post("/api/members", { data: { nick: "새내기", over65: true, interests: ["산책"] } })).status(), 200);
  await n.goto("/friends");
  await n.getByText("친구 0명", { exact: true }).waitFor();
  // 받은 요청도 보낸 요청도 없으면 펼칠 것이 없다
  await n.locator("main").getByText("받은 요청이 없어요").waitFor();
  assert.equal(await n.locator("[aria-controls=finder]").count(), 0);
  await shot(n, "friends-zero");

  // 추천은 친구 탭이 아니라 새 이웃 만나기에서만 보여 준다
  assert.equal(await a.getByText("추천 친구").count(), 0);
  await a.goto("/meet");
  await a.getByRole("article", { name: /3명 중 1번째/ }).waitFor();
  await a.getByRole("article").filter({ hasText: "정호 님" }).getByRole("list", { name: "관심사" }).waitFor();
  await btn(a, "친구 요청").click();
  assert.equal(await a.getByText(/예시|아는 분/).count(), 0);
  await a.getByText("정호 님께 친구 요청을 보냈어요").waitFor();
  await a.goto("/friends");
  // 보낸 요청은 친구 요청 상자를 펼치면 나온다. 받은 요청이 없으면 개수를 크게 보이지 않는다
  const box = a.locator("[aria-controls=finder]");
  await box.filter({ hasText: /보낸 요청 \d+개 보기/ }).waitFor();
  assert.equal(await a.getByRole("heading", { name: "보낸 요청" }).isVisible(), false);
  assert.equal(await a.locator("main").getByText(/^\d+개$/).count(), 0);
  await shot(a, "friends-sent-folded");
  await box.click();
  await a.getByRole("heading", { name: "보낸 요청" }).waitFor();
  await a.locator("#finder").getByText("정호", { exact: false }).first().waitFor();
  assert.ok((await a.locator("#finder").boundingBox()).y < (await a.locator("main li").first().boundingBox()).y);
  await shot(a, "friends-sent");
  await b.goto("/friends");
  await b.locator("[aria-controls=finder]").click();
  assert.equal(await b.locator("#finder article p").count(), 0); // 인사말 없이 온 요청에는 빈 따옴표를 보이지 않는다
  await shot(b, "friends-plain");
  await btn(b, "친구 할래요").click();
  await b.getByText("박금자 님과 친구가 됐어요.").waitFor();
  // 둘째 사람부터 이름이 시작하는 자리에 짧은 선이 있다
  assert.deepEqual(await b.getByRole("region", { name: "친구 목록" }).locator("li").evaluateAll((all) => all.map((e) => { const s = getComputedStyle(e, "::before"); return s.content === "none" ? null : [s.height, Math.abs(parseFloat(s.left) - (e.querySelector("b").getBoundingClientRect().left - e.getBoundingClientRect().left)) < 2]; }).filter((x, i) => i ? x?.[0] !== "1px" || !x[1] : x)), []);
  await shot(b, "friends-list");
  await b.getByRole("listitem").filter({ hasText: "박금자 님" }).getByRole("link", { name: "편지함 열기" }).click();
  await b.waitForURL(/letters\/\d/);
  s.box = new URL(b.url()).pathname;
  // 대화창에는 '뒤로'가 없고 하단 메뉴나 휴대폰 뒤로 가기로 나간다
  const back = b.locator("header").getByText("뒤로");
  const at = (u) => b.waitForURL((x) => x.pathname === u);
  const row = b.locator("main").getByRole("link", { name: /박금자 님/ });
  const tab = (name) => b.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link", { name }).click();
  await tab(/편지함/);
  await at("/letters");
  await row.click();
  await at(s.box);
  await btn(b, "대화방 나가기", true).waitFor();
  assert.equal(await back.count(), 0);
  await tab(/편지함/);
  await at("/letters");
  await tab(/친구/);
  await at("/friends");
  await row.click();
  await at(s.box);
  await b.goBack();
  await at("/friends");
  await row.click();
  await at(s.box);
  ok("인사말 없이 보낸 요청을 수락, 편지함을 열고 하단 메뉴로 나가기");
}
