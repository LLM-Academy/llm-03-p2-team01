// [편지함] 편지 쓰기와 읽기. friends.mjs가 b에 열어 둔 편지함에서 이어진다
import assert from "node:assert/strict";
import { open, btn, shot, listen, ok, ai } from "./kit.mjs";

export async function letters({ a, b, box }) {
  await btn(b, "편지 쓰기").click();
  await b.getByText("친구에게는 글만 가요").waitFor();
  assert.equal(await b.getByRole("button", { name: "목소리 그대로 올리기" }).count(), 0);
  await btn(b, "직접 작성할게요").click();
  await b.getByRole("textbox").fill("저는 어묵 가게요.");
  await shot(b, "letter-write");
  await btn(b, "편지 보내기").click();
  await btn(b, "네, 보낼게요").click();
  await b.getByText("편지가 박금자 님께 도착했어요.").waitFor();
  // 답장은 한 번만. 친구의 편지가 오면 다시 쓸 수 있다
  await b.getByText("답장은 한 번만 보낼 수 있어요.").waitFor();
  assert.equal(await b.getByRole("button", { name: "편지 쓰기" }).count(), 0);
  await a.request.post(`/api/mailbox/${box.split("/").at(-1)}/letters`, { data: { text: "저는 두부가 좋아요.", key: "turn" } });
  await btn(b, "편지 쓰기").waitFor();
  // 말로 쓴 편지. 읽어주는 소리는 어떤 글을 읽었는지만 적어 둔다.
  const v = await open(2);
  await listen(v, ["어 그 주말에 주말에 시장에 같이 가실래요"]);
  await v.goto(box);
  await btn(v, "다 봤어요").click(); // 저절로 열린 편지를 닫는다
  await btn(v, "편지 쓰기").click();
  await btn(v, "눌러서 말로 쓰기").click();
  await v.getByText("친구가 보낸 편지는 AI에 보내지 않아요").waitFor();
  await shot(v, "letter-consent");
  assert.equal(ai.letters.length, 0);
  await btn(v, "동의하고 말하기").click();
  await v.getByText("어 그 주말에").waitFor();
  await btn(v, "다 말했어요").click();
  // 말로 쓴 편지는 AI가 정리해 보여주고, 말한 그대로로 되돌릴 수 있다. 친구가 보낸 편지는 보내지 않는다
  await v.getByText("AI가 이렇게 정리했어요").waitFor();
  assert.equal(await v.getByRole("textbox").inputValue(), "주말에 시장에 같이 가실래요");
  assert.ok(ai.letters.length === 1 && !JSON.stringify(ai.letters[0].contents).includes("두부"));
  await shot(v, "letter-tidy");
  await btn(v, "말한 그대로 보기").click();
  assert.equal(await v.getByRole("textbox").inputValue(), "어 그 주말에 주말에 시장에 같이 가실래요");
  await btn(v, "정리한 글로 보기").click();
  await btn(v, "편지 보내기").click();
  await btn(v, "네, 보낼게요").click();
  await v.getByText("편지가 박금자 님께 도착했어요.").waitFor();
  await v.context().close();
  const r = await open(1);
  await r.addInitScript(() => { window.read = []; speechSynthesis.speak = (u) => { window.read.push(u.text); window.now = u; }; });
  let broken = true; // 처음 한 번은 편지를 열지 못한다
  await r.route("**/api/letters/*/open", (x) => { if (!broken) return x.continue(); broken = false; return x.fulfill({ status: 409, json: { error: "잠시 뒤에 다시 눌러 주세요." } }); });
  // 새 편지는 편지함 탭의 숫자로 알리고, 목록에서 골라 들어간다
  await r.goto("/");
  await r.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link", { name: /편지함.*3\s*통의 새 편지/ }).click();
  await r.waitForURL(/letters$/);
  const row = r.locator("main").getByRole("link", { name: /정호 님.*새 편지가 왔어요/ });
  await row.waitFor();
  await shot(r, "mailbox");
  await row.click();
  await r.waitForURL(/letters\/\d/);
  // 저절로 열지 못하면 큰 봉투를 눌러 연다
  const seal = r.getByRole("button", { name: "편지를 눌러보세요!" });
  await seal.waitFor();
  assert.equal(await seal.count(), 1);
  assert.equal(await r.getByText("주말에 시장에").count() + await r.getByText("저는 어묵 가게요.").count() + await r.getByText("저는 두부가 좋아요.").count(), 0); // 열기 전에는 내용이 없다
  await shot(r, "letter-new");
  // 누르면 편지지가 펼쳐지고 읽어 준다. 끝까지 읽으면 다음 편지가 저절로 열린다
  const sheet = r.getByRole("heading", { name: "정호 님이 보낸 편지" });
  await seal.click();
  await sheet.waitFor();
  await r.waitForFunction(() => window.read.filter((t) => t.includes("저는 어묵 가게요.")).length === 1);
  await shot(r, "letter");
  await r.evaluate(() => window.now.onend());
  await r.getByText("다음 편지를 보여 드릴게요.").waitFor();
  // 마지막 편지까지 읽으면 저절로 대화창으로 돌아와 글로 남는다
  await r.waitForFunction(() => window.read.filter((t) => t.includes("주말에 시장에")).length === 1);
  await r.evaluate(() => window.now.onend());
  await r.getByText("대화 화면으로 돌아갈게요.").waitFor();
  await r.getByRole("heading", { name: "정호 님", exact: true }).waitFor();
  const old = r.getByRole("listitem").filter({ hasText: "주말에 시장에 같이 가실래요" });
  await old.getByRole("button", { name: "듣기" }).click(); // 말풍선 옆 스피커로 다시 듣기
  assert.equal(await r.evaluate(() => window.read.filter((t) => t.includes("주말에 시장에")).length), 2);
  // 이미 읽은 대화는 봉투 없이 바로 대화창이 열린다
  await r.goto(box);
  await r.getByText("저는 어묵 가게요.").waitFor();
  assert.equal(await seal.count(), 0);
  await btn(r, "편지 쓰기").click();
  await r.getByRole("heading", { name: "정호 님께 편지 쓰기" }).waitFor();
  await btn(r, "뒤로").click();
  await btn(r, "편지 쓰기").click();
  await btn(r, "직접 작성할게요").click();
  await r.getByRole("textbox").fill("저도 가고 싶어요.");
  await btn(r, "편지 보내기").click();
  await btn(r, "네, 보낼게요").click();
  await r.getByText("편지가 정호 님께 도착했어요.").waitFor();
  await r.waitForFunction(() => innerHeight + scrollY >= document.documentElement.scrollHeight - 2); // 도착 안내가 하단 메뉴에 가리지 않는다
  await shot(r, "letters-read");
  // 내가 쓴 편지를 지우면 대화 화면에서 사라진다
  const own = r.getByRole("listitem").filter({ hasText: "저도 가고 싶어요." });
  await own.getByText("더 보기").click();
  await own.getByRole("button", { name: "이 편지 지우기" }).click();
  await own.getByRole("button", { name: "지울게요" }).click();
  await own.waitFor({ state: "detached" });
  // 대화창을 보는 중에 온 편지는 말풍선 자리에 봉투로 오고, 읽다가 뒤로 가면 대화창으로 돌아온다
  await b.request.post(`/api/mailbox/${box.split("/").at(-1)}/letters`, { data: { text: "내일 봬요.", key: "late" } });
  await r.getByRole("listitem").filter({ has: seal }).waitFor();
  await r.waitForTimeout(1500);
  assert.equal(await sheet.count() + await r.getByText("내일 봬요.").count(), 0); // 누르기 전에는 열리지 않는다
  const sealBox = await seal.boundingBox(), navBox = await r.getByRole("navigation", { name: "주요 메뉴" }).boundingBox();
  assert.ok(sealBox.y >= 0 && sealBox.y + sealBox.height <= navBox.y, "새 봉투가 화면에 보여야 한다");
  await shot(r, "letters");
  await seal.click();
  await sheet.waitFor();
  await r.goBack();
  await r.getByText("내일 봬요.").waitFor();
  assert.equal(await seal.count(), 0);
  // 새 편지가 있는 대화를 누르면 아무것도 더 누르지 않아도 편지가 열리고 읽어 준다
  for (const [who, text, key] of [[r, "몇 시에 갈까요?", "ask"], [b, "장바구니 챙길게요.", "later"]]) assert.ok((await who.request.post(`/api/mailbox/${box.split("/").at(-1)}/letters`, { data: { text, key } })).ok());
  await r.goto("/letters");
  await row.click();
  await sheet.waitFor();
  await r.waitForFunction(() => window.read.some((t) => t.includes("장바구니 챙길게요.")));
  await shot(r, "letter-auto");
  await btn(r, "다 봤어요").click();
  await r.getByRole("heading", { name: "정호 님", exact: true }).waitFor();
  assert.deepEqual([ai.asked.length, ai.letters.length], [0, 1]); // 직접 쓴 편지는 AI에 보내지 않는다
  await r.context().close();
  await a.goto(box);
  await a.getByText("저는 어묵 가게요.").waitFor();
  ok("글과 말로 편지 쓰기, 봉투를 눌러 펼치고 다 읽으면 글로 남기");
}
