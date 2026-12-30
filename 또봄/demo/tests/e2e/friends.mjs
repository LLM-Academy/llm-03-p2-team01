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
  await a.goto("/friends");
  await a.locator("[aria-controls=finder]").filter({ hasText: /친구 요청.*1개/ }).waitFor();
  assert.equal(await a.getByText("말순 님이 친구가 되고 싶어 해요").isVisible(), false);
  // 제목 '내 친구'는 화면에 보이지 않고 화면 읽기 프로그램에만 들린다
  assert.deepEqual(await a.getByRole("heading", { name: /^(내 )?친구$/ }).allTextContents(), ["내 친구"]);
  assert.ok((await a.getByRole("heading", { name: "내 친구", exact: true }).boundingBox()).height <= 1, "'내 친구'가 화면에 보이지 않아야 한다");
  await shot(a, "friends-folded");
  await a.locator("[aria-controls=finder]").click();
  await shot(a, "friends-open");
  assert.deepEqual(await a.locator("#finder article button").allTextContents(), ["친구 할래요", "다음에요"]);
  await btn(a, "친구 할래요").click();
  await a.getByText("말순 님과 친구가 됐어요.").waitFor();
  assert.equal(new URL(a.url()).pathname, "/friends"); // 수락해도 편지함으로 넘어가지 않는다
  // 친구 요청 상자와 목록 사이에 친구 수와 순서 버튼이 있다. 방금 된 친구도 바로 세고, 처음에는 가나다순이다
  const list = a.getByRole("region", { name: "친구 목록" });
  await list.getByRole("listitem").filter({ hasText: "말순 님" }).waitFor();
  const names = await list.locator("li b").allTextContents();
  assert.ok(names.length > 1);
  assert.deepEqual(names, [...names].sort((x, y) => x.localeCompare(y, "ko")));
  const total = await list.getByText(`친구|${names.length}명`, { exact: true }).boundingBox();
  assert.ok(total.y > (await a.locator("main").getByText("친구 요청", { exact: true }).boundingBox()).y && total.y < (await list.getByRole("listitem").first().boundingBox()).y, "친구 수 자리");
  // 친구추가 순은 방금 친구가 된 이웃이 맨 위에 온다
  await shot(a, "friends-name");
  await btn(a, "친구추가 순").click();
  const recent = await list.locator("li b").allTextContents();
  assert.equal(recent[0], "말순 님");
  assert.deepEqual(recent, (await (await a.request.get("/api/friends")).json()).friends.map((f) => `${f.user.nick} 님`));
  await shot(a, "friends-recent");
  await btn(a, "가나다 순").click();
  assert.deepEqual(await list.locator("li b").allTextContents(), names);
  ok("박금자 혼자서 받은 친구 요청 수락, 친구 수와 가나다 순·친구추가 순");

  // 친구가 없는 새 회원에게도 0명이라고 보인다
  const n = await open(0);
  assert.equal((await n.request.post("/api/members", { data: { nick: "새내기", over65: true, interests: ["산책"] } })).status(), 200);
  await n.goto("/friends");
  await n.getByText("친구|0명", { exact: true }).waitFor();
  await shot(n, "friends-zero");

  // 추천은 친구 탭이 아니라 새 이웃 만나기에서만 보여 준다
  assert.equal(await a.getByText("추천 친구").count(), 0);
  await a.goto("/meet");
  await a.getByText("1 / 3").waitFor();
  await a.getByRole("article").filter({ hasText: "정호 님" }).filter({ hasText: "나와 같은 점 3개" }).waitFor();
  await btn(a, "친구 요청").click();
  assert.equal(await a.getByText(/예시|아는 분/).count(), 0);
  await a.getByText("정호 님께 친구 요청을 보냈어요").waitFor();
  await a.goto("/friends");
  await a.getByRole("heading", { name: "보낸 요청" }).waitFor();
  // 받은 요청이 없어도 친구 요청 상자는 목록 위에 있고, 개수와 펼치기는 없다
  const none = await a.locator("main").getByText("받은 요청이 없어요").boundingBox();
  assert.ok(none.y < (await a.locator("main li").first().boundingBox()).y);
  assert.equal(await a.locator("[aria-controls=finder]").count(), 0);
  assert.equal(await a.locator("main").getByText(/^\d+개$/).count(), 0);
  await shot(a, "friends-none");
  await b.goto("/friends");
  await b.locator("[aria-controls=finder]").click();
  assert.equal(await b.locator("#finder article p").count(), 0); // 인사말 없이 온 요청에는 빈 따옴표를 보이지 않는다
  await shot(b, "friends-plain");
  await btn(b, "친구 할래요").click();
  await b.getByText("박금자 님과 친구가 됐어요.").waitFor();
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
