// [편지함] 편지 쓰기와 읽기. friends.mjs가 b에 열어 둔 편지함에서 이어진다
import assert from "node:assert/strict";
import { open, btn, shot, listen, ok, ai, shots } from "./kit.mjs";
import { SHORT_TITLES } from "../../lib/welfare-titles.ts";

// 편지함 맨 위의 복지 소식 알리미. 읽기만 하고, 편지 봉투 없이 내용이 바로 보인다
export async function welfare() {
  const w = await open(1);
  await w.goto("/letters");
  const row = w.locator("main").getByRole("listitem").first();
  await row.getByText("복지 소식 알리미").waitFor();
  await row.getByText("개의 새 소식").waitFor();
  const [band, head] = await Promise.all([row, w.getByRole("heading", { name: "편지함", exact: true })].map((x) => x.boundingBox()));
  assert.ok(head.y < 40 && head.height > 20 && band.y >= head.y + head.height && band.x < 1 && band.width >= w.viewportSize().width - 1, "제목 아래에 복지 소식이 화면 폭만큼 이어진다");
  await shot(w, "mailbox-welfare");
  await row.getByRole("link").click();
  await w.waitForURL(/letters\/welfare$/);
  await w.getByRole("heading", { name: "복지 소식 알리미" }).waitFor();
  await w.getByRole("link", { name: /치매상담콜센터 1899-9988/ }).waitFor();
  // 정부24에서 받은 혜택은 복지 탭에, 부산의 일자리는 일자리 탭에 온다. 아직 열지 않은 탭에는 새 소식의 수가 보인다
  await w.getByRole("article").first().getByText("가짜 보행기 지원").waitFor(); // 가장 최근 소식이 맨 위에 있다
  await w.getByRole("article").last().getByText("휴대전화 요금을 깎아 드려요").waitFor();
  assert.equal(await w.evaluate(() => scrollY), 0);
  assert.equal(await w.getByText("중구 일자리, 병원 건물 청소원").count(), 0);
  const [care, jobs] = ["복지", "일자리"].map((name) => w.getByRole("group", { name: "소식 종류" }).getByRole("button", { name: new RegExp(`^${name}`) }));
  assert.deepEqual([await care.getAttribute("aria-pressed"), await jobs.textContent()], ["true", "일자리1개의 새 소식"]);
  assert.ok((await jobs.boundingBox()).y >= 0, "소식을 내려도 탭이 보인다");
  await shot(w, "welfare-tabs");
  assert.equal(await w.getByText(/어르신께 보행기를 드려요|신분증을 가지고/).count(), 0); // 제목만 보이고 설명은 링크에서 본다
  const news = await w.getByRole("article").count();
  const links = await w.getByRole("link", { name: /자세한 내용 보기/ }).evaluateAll((x) => x.map((l) => [l.href.startsWith("https://"), l.target]));
  assert.ok(news && links.length === news && links.every(([https, target]) => https && target === "_blank"), "소식마다 관련 링크가 있어야 한다");
  assert.equal(await w.getByRole("textbox").count() + await w.getByRole("button", { name: /편지|쓰기|말로|차단|신고|나가기/ }).count(), 0);
  assert.equal(await w.getByRole("article").getByRole("button").count(), 0); // 소리로 듣기도 없다
  // 제목은 줄여 둔 것까지 모두 두 줄 안에 들어간다
  const tall = await w.getByRole("article").first().getByRole("heading").evaluate((h, titles) => {
    const [text, line] = [h.textContent, parseFloat(getComputedStyle(h).lineHeight)];
    const over = titles.filter((t) => { h.textContent = t; return h.offsetHeight > line * 2 + 2; });
    h.textContent = text;
    return over;
  }, [...SHORT_TITLES, ...(await w.getByRole("article").getByRole("heading").allTextContents())]);
  assert.deepEqual(tall, []);
  await shot(w, "welfare");
  assert.equal(await w.getByText(/답장은 할 수 없어요/).count(), 0);
  const bar = w.getByRole("group", { name: "소식 종류" }), before = await bar.boundingBox();
  await jobs.click();
  await w.getByRole("heading", { name: "일자리 소식 알리미" }).waitFor();
  assert.deepEqual([await w.locator("main li").getByText("일자리 소식 알리미").count(), await w.getByText("복지 소식 알리미").count()], [1, 0]); // 소식을 보낸 이름도 탭을 따른다
  await w.getByRole("article").getByText("중구 일자리, 병원 건물 청소원").waitFor();
  assert.deepEqual([await w.getByRole("article").count(), await jobs.getAttribute("aria-pressed")], [1, "true"]);
  assert.deepEqual(await bar.boundingBox(), before, "탭을 눌러도 탭 줄이 움직이지 않는다");
  await shot(w, "welfare-jobs");
  await care.click();
  await w.getByRole("article").first().getByText("가짜 보행기 지원").waitFor();
  await jobs.getByText("개의 새 소식").waitFor({ state: "detached" }); // 열어 본 탭의 숫자는 사라진다
  assert.equal(await w.getByText("뒤로").count(), 0); // 하단 메뉴로 나간다
  await w.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link", { name: /편지함/ }).click();
  await w.waitForURL(/letters$/);
  await row.getByText("복지 소식 알리미").waitFor();
  await row.getByText("개의 새 소식").waitFor({ state: "detached" });
  await w.goto("/welfare"); // 예전 주소도 대화방으로 간다
  await w.waitForURL(/letters\/welfare$/);
  await w.context().close();
  ok("복지 소식 알리미");
}

export async function letters({ a, b, box }) {
  await btn(b, "편지 쓰기").click();
  // 두 버튼이 홈의 상자처럼 화면을 가득 채우고, 낮은 화면에서도 내리지 않고 보인다
  await btn(b, "눌러서 말로 쓰기").waitFor();
  for (const height of [667, 844]) {
    await b.setViewportSize({ width: 390, height });
    const [say, type, nav] = await Promise.all([btn(b, "눌러서 말로 쓰기"), btn(b, "직접 작성할게요"), b.getByRole("navigation", { name: "주요 메뉴" })].map((x) => x.boundingBox()));
    assert.ok(say.height >= 180 && Math.abs(say.height - type.height) < 2 && type.y + type.height <= nav.y && nav.y - type.y - type.height < 60, `편지 쓰기 버튼 ${height}: ${JSON.stringify([say, type, nav])}`);
    if (shots) await b.screenshot({ path: `${shots}/letter-write-${height}.png` });
  }
  assert.equal(await b.getByText("친구에게는 글만 가요").count(), 0); // 목소리 전송 안내는 처음 동의받을 때만 보여준다
  assert.equal(await b.getByRole("button", { name: "목소리 그대로 올리기" }).count(), 0);
  await btn(b, "직접 작성할게요").click();
  // 들어 보기, 이어서 말하기, 지우고 다시는 흰 칸 바깥 아래에 나란히 있고, 쓰기 시작해도 쓰는 칸이 밀리지 않는다
  {
    const tools = ["들어 보기", "이어서 말하기", "지우고 다시"].map((name) => btn(b, name));
    const field = await b.getByRole("textbox").boundingBox();
    await b.getByRole("textbox").fill("저는 어묵 가게요.");
    await tools[0].waitFor();
    const [now, card, go, nav, ...row] = await Promise.all([b.getByRole("textbox"), b.locator("main .card"), btn(b, "편지 보내기"), b.getByRole("navigation", { name: "주요 메뉴" }), ...tools].map((x) => x.boundingBox()));
    assert.ok(go.y > now.y + now.height && row.every((x) => Math.abs(x.y - row[0].y) < 1 && Math.abs(x.width - row[0].width) < 1 && x.height >= 48 && x.y > card.y + card.height && x.y + x.height < nav.y), `세 버튼은 흰 칸 아래에 나란히: ${JSON.stringify([now, card, go, nav, ...row])}`);
    assert.equal(now.y, field.y);
  }
  await btn(b, "편지 보내기").waitFor();
  assert.equal(await b.getByText("님만 읽을 수 있어요").count(), 0);
  await shot(b, "letter-write");
  // 누르면 다시 묻지 않고 바로 보낸다
  await btn(b, "편지 보내기").click();
  await b.getByRole("heading", { name: "박금자 님과의 편지함" }).waitFor();
  assert.equal(await b.getByText(/잘 보냈어요|다른 이웃 소식/).count(), 0);
  // 답장은 한 번만. 친구의 편지가 오면 다시 쓸 수 있다
  assert.equal(await b.getByRole("button", { name: "편지 쓰기" }).count(), 0);
  await a.request.post(`/api/mailbox/${box.split("/").at(-1)}/letters`, { data: { text: "저는 두부가 좋아요.", key: "turn" } });
  await btn(b, "편지 쓰기").waitFor();
  // 말로 쓴 편지. 읽어주는 소리는 어떤 글을 읽었는지만 적어 둔다.
  const v = await open(2);
  await listen(v, ["어 그 주말에 주말에 시장에 같이 가실래요"]);
  await v.goto(box);
  await btn(v, "답장하기").click(); // 저절로 열린 편지에서 바로 답장을 쓴다
  await btn(v, "눌러서 말로 쓰기").click();
  await v.getByText("친구가 보낸 편지는 AI에 보내지 않아요").waitFor();
  await v.getByText("브라우저 회사의 서버로 보내져요").waitFor();
  await shot(v, "letter-consent");
  assert.equal(ai.letters.length, 0);
  await btn(v, "동의하고 말하기").click();
  await v.getByText("어 그 주말에").waitFor();
  await btn(v, "다 말했어요").click();
  // 말로 쓴 편지는 AI가 정리해 보여주고, 직접 고칠 수 있다. 친구가 보낸 편지는 보내지 않는다
  await v.getByText("AI가 이렇게 정리했어요").waitFor();
  assert.equal(await v.getByRole("textbox").inputValue(), "주말에 시장에 같이 가실래요");
  assert.ok(ai.letters.length === 1 && !JSON.stringify(ai.letters[0].contents).includes("두부"));
  // 정리한 글부터 버튼까지 화면을 내리지 않고 다 보인다. 낮은 화면에서도 같다
  const inView = async (h) => {
    await v.setViewportSize({ width: 390, height: h });
    await v.evaluate(() => scrollTo(0, 0));
    const [nav, ...parts] = await Promise.all([v.getByRole("navigation", { name: "주요 메뉴" }), v.getByText("AI가 이렇게 정리했어요"), v.getByRole("textbox"), v.getByText("글을 누르면 바로 고칠 수 있어요."), ...["편지 보내기", "지우고 다시"].map((n) => btn(v, n))].map((x) => x.boundingBox()));
    assert.ok(parts.every((x) => x.y >= 0 && x.y + x.height <= nav.y) && parts[1].height >= 100, `${h}: ${JSON.stringify([nav, ...parts])}`);
    await shot(v, `letter-tidy-${h}`);
  };
  for (const h of [667, 844]) await inView(h);
  assert.equal(await v.getByRole("button", { name: /들어 보기|이어서 말하기|그대로 보기|직접 고칠게요/ }).count(), 0);
  // 지우고 다시를 누르면 처음 고르는 화면으로 돌아가 다시 말한다
  await btn(v, "지우고 다시").click();
  await v.evaluate(() => window.say.push("주말에 시장에 갑시다"));
  await btn(v, "눌러서 말로 쓰기").click();
  await v.getByText("주말에 시장에 갑시다").waitFor();
  await btn(v, "다 말했어요").click();
  await v.getByText("AI가 이렇게 정리했어요").waitFor();
  // 버튼을 따로 누르지 않고 적힌 글을 눌러 바로 고친다. 다 지워도 쓰는 칸은 남는다
  await v.getByRole("textbox").click();
  await v.keyboard.press("ControlOrMeta+a");
  await v.keyboard.press("Delete");
  await v.keyboard.type("주말에 시장에 같이 가실래요");
  assert.equal(await v.getByRole("textbox").inputValue(), "주말에 시장에 같이 가실래요");
  await btn(v, "이어서 말하기").waitFor();
  await btn(v, "편지 보내기").click();
  await v.getByRole("heading", { name: "박금자 님과의 편지함" }).waitFor();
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
  const face = r.locator("main").getByRole("link", { name: "정호님이 올린 글 보기" });
  assert.equal(await face.locator('image[href="/character/grandpa.webp"]').count(), 1); // 친구 탭과 같은 프로필 그림
  assert.equal(await row.locator("svg").count(), 1); // 새 편지에는 봉투 그림이 있다
  assert.ok((await row.boundingBox()).width <= 390);
  // 둘째 사람부터 이름이 시작하는 자리에 짧은 선이 있다
  assert.deepEqual(await r.locator("main li").filter({ hasNot: r.locator('a[href="/letters/welfare"]') }).evaluateAll((all) => all.map((e) => { const s = getComputedStyle(e, "::before"); return s.content === "none" ? null : [s.height, Math.abs(parseFloat(s.left) - (e.querySelector("b").getBoundingClientRect().left - e.getBoundingClientRect().left)) < 2]; }).filter((x, i) => i ? x?.[0] !== "1px" || !x[1] : x)), []);
  await shot(r, "mailbox");
  // 그림을 누르면 편지가 아니라 그 친구가 올린 글로 가고, 휴대폰 뒤로 가기를 누르면 편지함으로 돌아온다
  await face.click();
  await r.waitForURL(/people\/2$/);
  await r.getByRole("heading", { name: "정호 님", exact: true }).waitFor();
  await r.getByRole("heading", { name: /^올린 글 \d+개$/ }).waitFor();
  await r.goBack();
  await r.waitForURL(/letters$/);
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
  await r.locator(".opening").waitFor();
  assert.ok(await r.evaluate(() => { // 접힌 편지지는 넓은 화면에서도 봉투보다 좁다
    const [slip, box] = [".slip", ".cover"].map((q) => document.querySelector(q).getBoundingClientRect());
    return slip.width < box.width;
  }));
  await sheet.waitFor();
  await r.waitForFunction(() => window.read.filter((t) => t.includes("저는 어묵 가게요.")).length === 1);
  // 편지를 읽는 동안에는 '뒤로'가 없다. 편지는 맨 윗줄과 버튼 줄 사이의 가운데에 오고, 다 읽었다는 안내가 나와도 움직이지 않는다
  const middle = () => r.evaluate(() => {
    const paper = document.querySelector("article").parentElement.getBoundingClientRect();
    return (paper.top + paper.bottom) / 2 - (document.querySelector("main h1").parentElement.getBoundingClientRect().bottom + document.querySelector("main .sticky.mt-auto").getBoundingClientRect().top) / 2;
  });
  assert.equal(await r.getByText("뒤로", { exact: true }).count(), 0);
  await shot(r, "letter");
  // 편지와 버튼이 화면을 내리지 않아도 모두 보인다. 길면 글자를 줄이되 22px보다 작게 하지 않는다
  for (const [width, height] of [[390, 844], [390, 740], [360, 740]]) {
    await r.setViewportSize({ width, height });
    await r.waitForTimeout(100);
    assert.ok(await r.evaluate(() => document.body.offsetHeight <= innerHeight), `${width}x${height}에서 새 편지가 넘친다`);
    const row = await Promise.all(["멈추기", "답장하기"].map((n) => btn(r, n, true).boundingBox()));
    assert.ok(row[0].y === row[1].y && Math.abs(row[0].width - row[1].width) < 2, "멈추기와 답장하기는 한 줄에 같은 크기");
    assert.equal(await r.locator("main button").count(), 2, "버튼은 두 개뿐이다");
  }
  await r.setViewportSize({ width: 390, height: 844 });
  assert.ok(Math.abs(await middle()) <= 4, `편지가 가운데에서 ${await middle()}px 벗어났다`);
  await r.evaluate(() => window.now.onend());
  await r.getByText("다음 편지를 보여 드릴게요.").waitFor();
  assert.ok(Math.abs(await middle()) <= 4, "안내가 나와도 편지가 가운데에 있어야 한다");
  await shot(r, "letter-done");
  // 마지막 편지는 다 읽어도 답장하기를 누를 수 있게 그대로 있고, 뒤로 가면 대화창에 글로 남는다
  await r.waitForFunction(() => window.read.filter((t) => t.includes("주말에 시장에")).length === 1);
  await r.evaluate(() => window.now.onend());
  await btn(r, "다시 듣기", true).waitFor();
  await r.waitForTimeout(3000);
  assert.equal(await btn(r, "답장하기", true).count(), 1);
  await r.goBack();
  await r.getByRole("heading", { name: "정호 님과의 편지함" }).waitFor();
  const old = r.getByRole("listitem").filter({ hasText: "주말에 시장에 같이 가실래요" });
  // 신고하기는 받은 편지마다 편지지 안의 맨 아래에 작게 있다. 누르면 아래에서 창이 올라와 이유를 묻는다
  const sheetUp = r.getByRole("dialog"), blockUp = btn(r, "차단하기", true), leaveUp = btn(r, "대화방 나가기", true);
  assert.equal(await btn(r, "메뉴", true).count(), 0);
  assert.equal(await r.getByRole("button", { name: "편지 신고하기" }).count(), await r.getByRole("article", { name: "정호 님이 쓴 편지" }).count());
  const flag = btn(old, "편지 신고하기"), [flagBox, paperBox] = await Promise.all([flag, old.getByRole("article")].map((x) => x.boundingBox()));
  assert.ok(flagBox.y > paperBox.y && flagBox.y + flagBox.height <= paperBox.y + paperBox.height && flagBox.height >= 48, "신고하기는 편지지 안에 있고 누르기 쉬워야 한다");
  assert.ok(flagBox.x > paperBox.x && flagBox.x - paperBox.x < 24, "신고하기는 편지지 왼쪽에 맞춘다");
  assert.equal((await leaveUp.innerText()).trim(), "나가기");
  if (shots) await r.screenshot({ path: `${shots}/letters-top.png` });
  await flag.click();
  await sheetUp.getByText("어떤 점이 불편하셨어요?").waitFor();
  const deck = await sheetUp.boundingBox();
  assert.ok(Math.abs(deck.y + deck.height - await r.evaluate(() => innerHeight)) <= 1 && deck.y > 0, "창은 화면 아래에 붙는다");
  for (const x of await sheetUp.getByRole("button").all()) assert.ok((await x.boundingBox()).height >= 56, "창의 버튼 높이");
  await shot(r, "letter-report");
  let reported;
  await r.route("**/api/reports", (x) => { reported = x.request().postDataJSON(); return x.fulfill({ json: { ok: true } }); }); // 운영 화면의 신고 수를 바꾸지 않는다
  await btn(sheetUp, "말이 불쾌해요").click();
  await sheetUp.getByText("신고를 접수했어요").waitFor();
  const letterOf = Number((await old.getAttribute("id")).split("-")[1]);
  assert.deepEqual([reported.kind, reported.target, reported.reason], ["message", letterOf, "말이 불쾌해요"]);
  await btn(sheetUp, "닫기", true).click();
  await sheetUp.waitFor({ state: "detached" });
  // 차단과 나가기는 한 번 더 묻고, '아니요'는 창을 닫는다
  await blockUp.click();
  await sheetUp.getByText("정호 님을 차단할까요?").waitFor();
  const [yes, no] = await Promise.all([btn(sheetUp, "차단하기", true), btn(sheetUp, "아니요")].map((x) => x.boundingBox()));
  assert.ok(yes.y === no.y && yes.width === no.width && yes.height === no.height, "차단하기와 아니요는 한 줄로 나란히");
  await shot(r, "letters-block");
  await btn(sheetUp, "아니요").click();
  await sheetUp.waitFor({ state: "detached" });
  await leaveUp.click();
  await sheetUp.getByText("대화방에서 나갈까요?").waitFor();
  await shot(r, "letters-leave");
  await r.goBack(); // 휴대폰 뒤로 가기는 창만 닫는다
  await sheetUp.waitFor({ state: "detached" });
  await old.waitFor();
  // 대화창에는 '뒤로'가 없고, 맨 위 줄에 이름이, 그 오른쪽 끝에 차단하기와 나가기가 겹치지 않고 붙어 있다
  assert.equal(await r.getByText("뒤로", { exact: true }).count(), 0);
  for (const width of [390, 360]) {
    await r.setViewportSize({ width, height: 844 });
    const top = await Promise.all([r.getByRole("heading", { name: "정호 님과의 편지함" }), blockUp, leaveUp].map((x) => x.boundingBox()));
    assert.ok(top[0].y < 72 && top[0].height < 72 && [1, 2].every((i) => top[i].height >= 48 && top[i].x >= top[i - 1].x + top[i - 1].width && Math.abs(top[i].y + top[i].height / 2 - top[0].y - top[0].height / 2) < 4) && Math.abs(width - 15 - top[2].x - top[2].width) < 2, `폭 ${width}에서 이름 오른쪽 끝에 두 버튼이 붙어 있어야 한다`);
    await shot(r, `letters-top-${width}`);
    assert.ok(top[1].height <= 72 && top[2].height <= 72, `폭 ${width}에서 버튼 글자가 세로로 쪼개지지 않아야 한다`);
    const [hello, stamp] = await Promise.all([old.getByText("박금자 님께,"), old.locator("svg").first()].map((x) => x.boundingBox()));
    assert.ok(hello.y < stamp.y + stamp.height && stamp.y < hello.y + hello.height, `폭 ${width}에서 받는 사람과 우표가 한 줄이어야 한다`);
  }
  await r.setViewportSize({ width: 390, height: 844 });
  const heard = () => r.evaluate(() => window.read.filter((t) => t.includes("주말에 시장에")).length);
  const before = await heard();
  await btn(old, "편지 읽어주기").click(); // 편지지 안의 읽어주기로 다시 듣기
  await r.waitForFunction((n) => window.read.filter((t) => t.includes("주말에 시장에")).length === n, before + 1); // 서버에 먼저 물어본 뒤 기기 음성으로 읽는다
  // 편지지에는 받는 사람과 보낸 사람이 적혀 있고, 글꼴은 고딕이다
  await old.getByText("박금자 님께,").waitFor();
  await old.getByText("- 정호 올림").waitFor();
  assert.match(await old.locator("p.whitespace-pre-wrap").evaluate((e) => getComputedStyle(e).fontFamily), /^"?NanumSquare Web/);
  // 이미 읽은 대화는 봉투 없이 바로 대화창이 열린다
  await r.goto(box);
  await r.getByText("저는 어묵 가게요.").waitFor();
  assert.equal(await seal.count(), 0);
  await btn(r, "편지 쓰기").click();
  await r.getByRole("heading", { name: "정호 님께 편지 쓰기" }).waitFor();
  assert.equal(await r.getByText("뒤로", { exact: true }).count(), 0); // 편지를 쓰는 동안에도 '뒤로'가 없고, 휴대폰 뒤로 가기로 대화창에 돌아온다
  await r.goBack();
  await btn(r, "편지 쓰기").click();
  await btn(r, "직접 작성할게요").click();
  await r.getByRole("textbox").fill("저도 가고 싶어요.");
  await btn(r, "편지 보내기").click();
  await r.getByRole("heading", { name: "정호 님과의 편지함" }).waitFor();
  await r.getByText("저도 가고 싶어요.").waitFor();
  await r.waitForFunction(() => innerHeight + scrollY >= document.documentElement.scrollHeight - 2); // 도착 안내가 하단 메뉴에 가리지 않는다
  await shot(r, "letters-read");
  // 내가 쓴 편지를 지우면 대화 화면에서 사라진다
  const own = r.getByRole("listitem").filter({ hasText: "저도 가고 싶어요." });
  assert.equal(await r.getByText("하루에 한 번씩").count(), 0); // 보낸 뒤에는 잘 보냈다는 말만 한다
  const erase = r.getByRole("button", { name: "편지 지우기" });
  assert.equal(await erase.count(), 1); // 지난 대화의 편지에는 지우기가 없다
  await own.getByRole("button", { name: "편지 지우기" }).click();
  await own.getByText("정호님한테도 사라져요. 지울까요?").waitFor();
  const [wipe, keep] = await Promise.all(["지우기", "아니요"].map((name) => own.getByRole("group").getByRole("button", { name }).boundingBox()));
  assert.ok(wipe.y === keep.y && wipe.width === keep.width && wipe.height === keep.height && wipe.height >= 70, "지우기와 아니요는 차단하기와 같은 크기로 나란히");
  assert.equal(await erase.count(), 1); // 눌러도 버튼은 그대로 있다
  // 읽어주기는 받은 편지에만 있다
  const mine = r.getByRole("listitem").filter({ has: r.getByRole("article", { name: "내가 쓴 편지" }) }), got = r.getByRole("listitem").filter({ has: r.getByRole("article", { name: "정호 님이 쓴 편지" }) });
  assert.ok(await mine.count() && await got.count());
  assert.equal(await mine.getByRole("button", { name: "편지 읽어주기" }).count(), 0);
  assert.equal(await got.getByRole("button", { name: "편지 읽어주기" }).count(), await got.count());
  await shot(r, "letters-erase");
  await own.getByRole("group").getByRole("button", { name: "지우기" }).click();
  await own.waitFor({ state: "detached" });
  // 지우면 도착 안내가 없어지고 빈 칸에서 다시 쓸 수 있다
  await btn(r, "편지 쓰기").click();
  await btn(r, "직접 작성할게요").click();
  assert.equal(await r.getByRole("textbox").inputValue(), "");
  await r.goBack();
  await btn(r, "편지 쓰기").waitFor();
  // 상대가 읽으면 지우기만 사라진다. "편지가 오는 중"은 상대가 보낸 편지가 배달되는 동안에만 보인다
  const sentId = (await (await r.request.post(`/api/mailbox/${box.split("/").at(-1)}/letters`, { data: { text: "시장 앞에서 봬요.", key: "read" } })).json()).id;
  await erase.waitFor();
  const coming = r.getByText("편지가 오는 중···");
  assert.equal(await coming.count(), 0);
  assert.ok((await b.request.post(`/api/letters/${sentId}/open`, { data: {} })).ok());
  await erase.waitFor({ state: "detached" });
  assert.equal(await coming.count(), 0);
  const road = `**/api/mailbox/${box.split("/").at(-1)}`; // 검사에서는 편지가 바로 도착하므로 배달 중인 답을 흉내 낸다
  await r.route(road, async (x) => { const res = await x.fetch(); return x.fulfill({ response: res, json: { ...await res.json(), coming: true } }); });
  await coming.waitFor();
  await shot(r, "letters-coming");
  await r.unroute(road);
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
  assert.equal(await erase.count() + await coming.count(), 0); // 답장이 오면 지우기도, 오는 중도 없다
  assert.equal(await seal.count(), 0);
  // 새 편지가 있는 대화를 누르면 아무것도 더 누르지 않아도 편지가 열리고 읽어 준다
  for (const [who, text, key] of [[r, "몇 시에 갈까요?", "ask"], [b, "장바구니 챙길게요.", "later"]]) assert.ok((await who.request.post(`/api/mailbox/${box.split("/").at(-1)}/letters`, { data: { text, key } })).ok());
  await r.goto("/letters");
  await row.click();
  await r.locator(".cover").waitFor();
  assert.equal(await r.getByText("뒤로", { exact: true }).count(), 0); // 봉투가 열리는 동안에도 '뒤로'가 없다
  const closed = await r.locator(".cover").boundingBox();
  await r.locator(".opening").waitFor();
  assert.deepEqual(await r.locator(".cover").boundingBox(), closed); // 큰 봉투가 있던 자리에서 그대로 열린다
  await sheet.waitFor();
  await r.waitForFunction(() => window.read.some((t) => t.includes("장바구니 챙길게요.")));
  await shot(r, "letter-auto");
  // 답장하기를 누르면 읽던 소리를 멈추고 바로 쓰는 화면이 열린다. 뒤로 가면 대화창이다
  await btn(r, "답장하기", true).click();
  await r.getByRole("heading", { name: "정호 님께 편지 쓰기" }).waitFor();
  await r.goBack();
  await r.getByRole("heading", { name: "정호 님과의 편지함" }).waitFor();
  assert.deepEqual([ai.asked.length, ai.letters.length], [0, 2]); // 직접 쓴 편지는 AI에 보내지 않는다
  await r.context().close();
  await a.goto(box);
  await a.getByText("저는 어묵 가게요.").waitFor();
  // 대화방을 나가면 편지함으로 돌아가고 목록에서 사라진다. 다른 검사가 쓰지 않는 정호와 말순의 대화방으로 본다
  const x = await open(2);
  await x.goto("/letters");
  const room = x.locator("main").getByRole("link", { name: /말순 님/ });
  await room.click();
  await x.waitForURL(/letters\/\d/);
  await btn(x, "대화방 나가기", true).click();
  await btn(x, "나가기", true).click();
  await x.waitForURL(/letters$/);
  await x.locator("main").getByRole("link", { name: /박금자 님/ }).waitFor();
  assert.equal(await room.count(), 0);
  await x.context().close();
  ok("글과 말로 편지 쓰기, 봉투를 눌러 펼치고 다 읽으면 글로 남기");
}
