// [취미이야기방] 이야기와 사진 올리기, 댓글, 말로 쓰기
import assert from "node:assert/strict";
import { open, btn, shot, shots, listen, denied, ok, ai } from "./kit.mjs";

// 다른 검사가 쓰는 글 번호를 s.postId에 남긴다
export async function voice(s) {
  const { a, b } = s;
  await a.goto("/memory");
  // 올리기 버튼은 목록을 내려도 하단 메뉴 바로 위 같은 자리에 떠 있다
  await a.getByRole("article").first().waitFor();
  const lowerMenu = await a.getByRole("navigation", { name: "주요 메뉴" }).boundingBox();
  for (const to of [0, 600, 99999]) {
    await a.evaluate((y) => scrollTo(0, y), to);
    const up = await btn(a, "글쓰기").boundingBox();
    assert.ok(up.height < 70 && up.y + up.height <= lowerMenu.y && lowerMenu.y - up.y - up.height < 20, `올리기 버튼 자리 ${to}: ${up.y}`);
  }
  await btn(a, "이 주제로 이야기하기").click();
  // 말로 쓰기와 직접 작성은 좌우로 나란히 있고, 목소리를 그대로 올리는 버튼은 없다
  const [say, type] = [await btn(a, "눌러서 말로 쓰기").boundingBox(), await btn(a, "직접 작성할게요").boundingBox()];
  assert.ok(say.y === type.y && say.height === type.height && say.x + say.width < type.x, "말로 쓰기와 직접 작성 자리");
  assert.equal(await a.getByRole("button", { name: "목소리 그대로 올리기" }).count(), 0);
  // 예전에 목소리로 올린 이야기는 계속 들을 수 있다. 녹음 화면은 노래잔치에서 확인한다
  const sent = await a.evaluate(async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const r = new MediaRecorder(stream, { mimeType: "audio/webm;codecs=opus" });
    const parts = [];
    r.ondataavailable = (e) => parts.push(e.data);
    r.start();
    await new Promise((done) => setTimeout(done, 1600));
    await new Promise((done) => { r.onstop = done; r.stop(); });
    stream.getTracks().forEach((t) => t.stop());
    const mediaId = (await (await fetch("/api/media?purpose=talk&ms=1600", { method: "POST", body: new Blob(parts, { type: r.mimeType }) })).json()).id;
    const promptId = (await (await fetch("/api/memory")).json()).topic.id;
    const body = JSON.stringify({ text: "", mediaId, promptId, key: crypto.randomUUID() });
    return Promise.all([1, 2].map(() => fetch("/api/posts", { method: "POST", headers: { "content-type": "application/json" }, body }).then((x) => x.status)));
  });
  assert.deepEqual(sent, [200, 200]);
  await a.reload();
  await a.locator("h1").waitFor();
  const posts = (await (await a.request.get("/api/memory")).json()).posts.filter((p) => p.author.id === 1 && p.voice); // 예전 고민 글(목소리 없음)은 빼고 센다
  assert.equal(posts.length, 1);
  const { id: postId, voice } = posts[0];
  s.postId = postId;
  const seconds = await b.goto("/").then(() => b.evaluate(async (u) => (await new AudioContext().decodeAudioData(await (await fetch(u)).arrayBuffer())).duration, `/api/media/${voice.id}`));
  assert.ok(seconds > 1, `녹음 길이 ${seconds}`);
  const part = await b.request.get(`/api/media/${voice.id}`, { headers: { Range: "bytes=0-9" } });
  assert.equal(part.status(), 206);
  assert.equal((await part.body()).length, 10);
  ok("목소리 이야기를 두 번 보내도 한 번 게시, 새로고침 후 다른 회원이 재생");

  await denied(b);
  await b.goto("/festival");
  for (const name of ["다정한", "잔치 들어가기", "나도 부르기", "노래 부르기"]) await btn(b, name).click();
  await b.getByText("마이크를 쓸 수 없어요").waitFor();
  await b.goto(`/posts/${postId}`);
  // 답장 쓰기는 글을 내리지 않아도 보이고, 누르면 쓰는 칸이 첫 화면에 열린다
  assert.ok(await btn(b, "댓글 쓰기").evaluate((e) => { const r = e.getBoundingClientRect(); return scrollY === 0 && r.top > 0 && r.bottom < innerHeight; }));
  // 좋아요, 댓글 쓰기, 친구 버튼은 세로형 칸으로 한 줄에 있다
  const tiles = await Promise.all([b.getByRole("button", { name: /^좋아요/ }).first(), btn(b, "댓글 쓰기")].map((x) => x.boundingBox()));
  assert.ok(tiles[0].y === tiles[1].y && tiles.every((t) => t.height >= 110), "세로형 버튼 자리");
  await btn(b, "댓글 쓰기").click();
  assert.ok(await btn(b, "눌러서 말로 쓰기").evaluate((e) => e.getBoundingClientRect().bottom < innerHeight / 2 + 100));
  await btn(b, "직접 작성할게요").click();
  // 올리기 버튼은 쓰기 전부터 쓰는 칸 바로 밑에 있어 글자판(약 340px)에 가리지 않는다
  assert.ok(await btn(b, "댓글 올리기").evaluate((e) => { const r = e.getBoundingClientRect(), t = document.querySelector("textarea").getBoundingClientRect(); return r.top >= t.bottom && r.top - t.bottom < 30 && r.bottom < 500; }));
  await btn(b, "댓글 올리기").click();
  await b.getByText("하고 싶은 말을 먼저 써 주세요.").waitFor();
  await b.getByRole("textbox").fill("저희도 그래요. 먼저 전화해 보셨어요?");
  // 쓰고 나면 올리기 버튼이 화면을 내리지 않아도 하단 메뉴 위에 보인다
  assert.ok(await btn(b, "댓글 올리기").evaluate((e) => { const r = e.getBoundingClientRect(); return r.top > 0 && r.bottom <= document.querySelector("nav").getBoundingClientRect().top; }));
  // 쓰는 화면은 내리지 않아도 모두 보인다
  for (const height of [740, 844]) { await b.setViewportSize({ width: 390, height }); assert.ok(await b.evaluate(() => document.documentElement.scrollHeight <= innerHeight), `댓글 쓰기: 높이 ${height}에서 넘친다`); }
  await shot(b, "reply-write");
  await btn(b, "댓글 올리기").click();
  // 올린 뒤에는 내 답장과 올렸다는 말이 함께 보인다
  const sentReply = b.getByRole("article").filter({ hasText: "저희도 그래요." });
  await sentReply.getByText("내 댓글", { exact: true }).waitFor();
  await b.waitForFunction(() => { const e = [...document.querySelectorAll("[role=status]")].find((x) => x.textContent === "댓글을 올렸어요."); if (!e) return false; const r = e.getBoundingClientRect(); return r.top > 0 && r.bottom < document.querySelector("nav").getBoundingClientRect().top; });
  if (shots) await b.screenshot({ path: `${shots}/reply-done.png` });
  await shot(b, "post");
  ok("마이크를 거절해도 글로 답장");
}

export async function daily() {
  const d = await open(5);
  await d.goto("/");
  await d.getByRole("link", { name: "이야기방" }).click();
  await d.waitForURL(/memory/);
  await d.getByText("다들 무슨 꽃 키우세요?").waitFor();
  await d.getByText("다들 점심은 뭐 드셨어요?").waitFor();
  await shot(d, "memory");
  // 글만 있는 이야기에는 듣기가 없고, 목소리로 올린 이야기에만 남는다
  assert.equal(await d.locator("main").getByRole("button", { name: "듣기", exact: true }).count(), 0);
  await d.getByRole("button", { name: /목소리 듣기/ }).waitFor();
  // 카드에서 바로 누르는 것은 좋아요와 댓글이다. 친구 요청은 이름을 눌러 들어간 화면에서 한다
  assert.equal(await d.locator("main article").getByText(/친구 요청/).count(), 0);
  // 이름을 누르면 그 사람이 올린 글만 모아 보이고 친구 요청이 있다
  await d.getByRole("link", { name: "정호 님이 올린 글과 친구 요청" }).first().click();
  await d.waitForURL(/people\/2$/);
  await d.getByRole("heading", { name: "정호 님" }).waitFor();
  assert.equal(await d.getByRole("heading", { name: /^올린 글/ }).textContent(), `올린 글 ${await d.locator("main article").count()}개`);
  await d.locator("main").getByText(/친구 요청|편지함 열기/).first().waitFor();
  await shot(d, "people");
  // 글을 열었다가 뒤로 가면 그 사람의 화면, 한 번 더 가면 방으로 돌아온다
  await d.locator("main article").first().getByRole("button", { name: /^댓글/ }).click();
  await d.getByRole("link", { name: "이야기 열기" }).click();
  await d.waitForURL(/posts/);
  await d.locator("header").getByText("뒤로").click();
  await d.waitForURL(/people\/2$/);
  await d.locator("header").getByText("뒤로").click();
  await d.waitForURL(/memory$/);
  await d.locator("main article").first().waitFor();
  // 종류는 버튼처럼 보이지 않고, 이웃을 보는 곳은 버튼 모양이다. 올리기 버튼은 글의 버튼을 가리지 않게 화면 폭을 채운다
  await d.getByRole("link", { name: "정호 님이 올린 글과 친구 요청" }).first().getByText("이웃 보기", { exact: true }).waitFor();
  assert.ok((await btn(d, "글쓰기").boundingBox()).width > 300);
  const names = () => d.locator("main article").allTextContents();
  const newest = await names();
  assert.equal(await d.getByRole("button", { name: /순$/ }).count(), 0);
  // 종류를 고르면 그 이야기만 남고, 전체를 누르면 모두 돌아온다
  const kinds = d.getByRole("group", { name: "종류" });
  assert.ok((await kinds.boundingBox()).height < 60);
  await btn(kinds, "취미").click();
  const hobby = await names();
  assert.ok(hobby.length > 0 && hobby.length < newest.length);
  await btn(kinds, "전체").click();
  assert.deepEqual(await names(), newest);
  // 취미나 일상을 고르고, 사진 없이 한마디만 올릴 수 있다
  await btn(d, "글쓰기").click();
  await btn(d, "사진 없이 쓰기").click();
  await btn(d, "직접 작성할게요").click();
  await d.getByRole("textbox").fill("오늘 하늘이 참 곱네요.");
  await btn(d, "다음: 확인하기", true).click();
  await btn(d, "일상", true).click();
  await d.getByRole("button", { name: "일상", pressed: true }).waitFor();
  await btn(d, "이야기 올리기", true).click();
  await d.getByRole("status").getByText("이야기를 올렸어요.").waitFor();
  await d.getByRole("article").filter({ hasText: "오늘 하늘이 참 곱네요." }).getByText("일상", { exact: true }).waitFor();
  assert.equal(await d.getByRole("group").count(), 1); // 위에서 고르는 것은 종류 하나다
  // 오늘의 이야깃거리는 목록 맨 위에 있고, 누르면 사진과 종류를 고르지 않고 바로 쓴다
  const { topic } = await (await d.request.get("/api/memory")).json();
  const today = d.getByRole("region", { name: "오늘의 이야깃거리" });
  await today.getByRole("heading", { name: topic.text }).waitFor();
  assert.ok((await today.boundingBox()).y < (await d.getByRole("article").first().boundingBox()).y);
  // 이웃의 글이 밀리지 않게 작게 둔다
  assert.ok((await today.boundingBox()).height < 150);
  // 옛 부산 이야기는 누른 뒤에 보이고, 쓰는 칸이 열리면 감춘다
  const old = { id: 101, topic: "영도다리", room: "old", text: "영도다리가 들리는 모습을 보신 적 있으세요?", story: "1934년에 놓인 영도다리는 배가 지나가도록 다리 한쪽을 들어 올렸어요. 1966년에 멈췄다가 2013년, 47년 만에 다시 움직였어요." };
  const p = await d.context().newPage();
  await p.route("**/api/room", async (r) => { const response = await r.fetch(); await r.fulfill({ response, json: { ...(await response.json()), topic: old } }); });
  await p.goto("/memory");
  await btn(p, "이 주제로 이야기하기").waitFor();
  assert.equal(await p.getByText(old.story).count(), 0);
  await btn(p, "이 주제로 이야기하기").click();
  await p.getByText("실제 사진이 아닌 그림이에요.").waitFor();
  for (const height of [740, 844]) { await p.setViewportSize({ width: 390, height }); assert.ok(await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight), `옛 부산 이야기: 높이 ${height}에서 넘친다`); }
  await shot(p, "topic-old");
  await btn(p, "직접 작성할게요").click();
  await p.getByText(old.story).waitFor({ state: "hidden" });
  // 닫으면 그날은 다시 열어도 보이지 않고, 다음 날 다시 나온다
  const strip = p.getByRole("region", { name: "오늘의 이야깃거리" });
  await p.goto("/memory");
  await btn(strip, "닫기").click();
  assert.equal(await strip.count(), 0);
  await p.reload();
  await p.getByRole("article").first().waitFor();
  assert.equal(await strip.count(), 0);
  await p.evaluate(() => localStorage.setItem("ttobom-topic-closed", "2020-01-01"));
  await p.reload();
  await strip.waitFor();
  await p.close();
  await btn(today, "이 주제로 이야기하기").click();
  await d.getByRole("heading", { name: topic.text }).waitFor();
  assert.equal(await d.getByRole("article").count(), 0);
  await btn(d, "직접 작성할게요").click();
  await d.getByRole("textbox").fill("그 시절이 그립네요.");
  for (const height of [740, 844]) { await d.setViewportSize({ width: 390, height }); assert.ok(await d.evaluate(() => document.documentElement.scrollHeight <= innerHeight), `이야깃거리 쓰기: 높이 ${height}에서 넘친다`); }
  await shot(d, "memory-topic");
  await btn(d, "이야기 올리기", true).click();
  await d.getByRole("article").filter({ hasText: "그 시절이 그립네요." }).getByText(`이야깃거리 · ${topic.topic}`).waitFor();
  await shot(d, "memory-told");
  // 목록에서 좋아요를 누르고 거둔다. 내 글에는 누르는 버튼이 없다. 공유 버튼은 없다
  const cheered = d.getByRole("article").filter({ hasText: "베란다 화분" });
  await cheered.getByRole("button", { name: "좋아요", exact: true, pressed: false }).click();
  await cheered.getByRole("button", { name: "좋아요 1", exact: true, pressed: true }).click();
  await cheered.getByRole("button", { name: "좋아요", exact: true, pressed: false }).waitFor();
  assert.equal(await btn(cheered, "공유").count(), 0);
  await shot(d, "memory-cheer");
  assert.equal(new URL(d.url()).pathname, "/memory");
  assert.equal(await d.getByRole("article").filter({ hasText: "오늘 하늘이 참 곱네요." }).getByRole("button", { name: /좋아요/ }).count(), 0);
  // 사진과 함께 올리면 다른 회원에게 보인다
  const png = await d.evaluate(() => { const c = document.createElement("canvas"); c.width = 1200; c.height = 800; const g = c.getContext("2d"); g.fillStyle = "#b99f7a"; g.fillRect(0, 0, 1200, 800); g.fillStyle = "#6b5a43"; g.fillRect(150, 300, 900, 380); return c.toDataURL("image/png").split(",")[1]; });
  await btn(d, "글쓰기").click();
  assert.equal(await d.getByRole("group", { name: "종류" }).count(), 0);
  await d.getByText("3단계 중 1단계").waitFor();
  assert.match(await d.locator("[aria-current=step]").textContent(), /사진/);
  assert.equal(await d.getByText("이야기를 올렸어요.").count(), 0);
  assert.equal(await d.getByText(/손주 자랑|사진은 없어도/).count(), 0);
  assert.equal(await d.getByRole("article").count(), 0); // 올리는 동안에는 목록을 숨긴다
  await shot(d, "memory-add");
  await d.locator("#snap").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
  await d.getByAltText("고른 사진").waitFor();
  // 다음 단계로 가는 버튼은 화면을 내리지 않아도 하단 메뉴 위에 보인다
  const seenNow = (name) => btn(d, name, true).evaluate((e) => { const y = e.getBoundingClientRect(); return scrollY === 0 && y.top > 0 && y.bottom <= document.querySelector("nav").getBoundingClientRect().top; });
  // 단계마다 화면을 내리지 않아도 모두 보인다
  const fits = async (name) => { for (const height of [740, 844]) { await d.setViewportSize({ width: 390, height }); const over = await d.evaluate(() => document.documentElement.scrollHeight - innerHeight); assert.ok(over <= 0, `${name}: 높이 ${height}에서 ${over}px 넘친다`); } };
  await fits("사진"); await shot(d, "memory-picked");
  assert.ok(await seenNow("다음: 이야기 쓰기"));
  await btn(d, "다음: 이야기 쓰기", true).click();
  await fits("이야기 고르기");
  await shot(d, "memory-write");
  await btn(d, "직접 작성할게요").click();
  assert.ok(await btn(d, "다음: 확인하기").evaluate((e) => { const r = e.getBoundingClientRect(), t = document.querySelector("textarea").getBoundingClientRect(); return r.top >= t.bottom && r.top - t.bottom < 30 && r.bottom < 500; }));
  await shot(d, "memory-empty");
  await d.getByRole("textbox").fill("결혼하고 처음 살던 집이에요.");
  await fits("이야기 쓰기");
  await shot(d, "memory-photo");
  await btn(d, "다음: 확인하기", true).click();
  // 앞 단계로 돌아가도 묻지 않으며 사진과 글이 남는다
  await d.locator("header").getByText("뒤로").click();
  assert.equal(await d.getByRole("textbox").inputValue(), "결혼하고 처음 살던 집이에요.");
  await d.goBack();
  await d.getByText("3단계 중 1단계").waitFor();
  await d.getByAltText("고른 사진").waitFor();
  await btn(d, "다음: 이야기 쓰기", true).click();
  await btn(d, "다음: 확인하기", true).click();
  // 종류를 고르지 않으면 올라가지 않고, 골라 달라고 알린다
  assert.equal(await d.getByRole("button", { pressed: true }).count(), 0);
  await btn(d, "이야기 올리기", true).click();
  await d.getByText("취미와 일상 중 하나를 먼저 골라 주세요.").waitFor();
  await btn(d, "취미", true).click();
  assert.equal(await d.getByText("하나를 먼저 골라 주세요.").count(), 0);
  await d.getByText("결혼하고 처음 살던 집이에요.").waitFor();
  assert.ok(await seenNow("이야기 올리기"));
  assert.match(await d.locator("[aria-current=step]").textContent(), /확인/);
  assert.equal(await d.getByRole("list", { name: "글쓰기 단계" }).getByText("마침").count(), 2);
  await fits("확인");
  await shot(d, "memory-check");
  await btn(d, "이야기 올리기", true).dblclick();
  const mine = d.getByRole("article").filter({ hasText: "결혼하고 처음 살던 집이에요." });
  await mine.getByText("취미", { exact: true }).waitFor();
  await mine.getByAltText("순자 님이 올린 사진").waitFor();
  assert.equal(await mine.count(), 1);
  await shot(d, "memory-done");
  const peer = await open(2);
  await peer.goto("/memory");
  await peer.getByAltText("순자 님이 올린 사진").waitFor();
  // 답장이 둘 이상이면 글을 열지 않고 목록에서 모두 펼쳐 보고, 바로 쓰는 화면으로 간다
  const sky = (await (await peer.request.get("/api/room")).json()).posts.find((p) => p.text === "오늘 하늘이 참 곱네요.").id;
  for (const text of ["여기도 구름이 예뻐요.", "산책 다녀오셨어요?"]) assert.equal((await peer.request.post(`/api/posts/${sky}/replies`, { data: { text, key: text } })).status(), 200);
  const talk = peer.getByRole("article").filter({ hasText: "오늘 하늘이 참 곱네요." });
  // 세 문장이 넘는 이야기는 접어 두고 더보기로 펼친다. 이야기를 누르면 그 글로 들어간다
  assert.equal((await peer.request.post("/api/posts", { data: { room: "free", text: "아침에 시장에 갔어요. 고등어를 샀어요. 무도 하나 샀지요. 저녁에 조려 먹으려고요.", key: "long-story" } })).status(), 200);
  const long = peer.getByRole("article").filter({ hasText: "아침에 시장에 갔어요." });
  await btn(long, "더보기").waitFor();
  assert.equal(await long.getByText("저녁에 조려").count(), 0);
  await shot(peer, "memory-fold");
  await btn(long, "더보기").click();
  await long.getByText("저녁에 조려").waitFor();
  await btn(long, "접기", true).click();
  assert.equal(await btn(talk, "더보기").count(), 0);
  await long.getByText("아침에 시장에 갔어요.").click();
  await peer.waitForURL(/posts\/\d+$/);
  await peer.getByText("저녁에 조려").waitFor();
  await peer.locator("header").getByText("뒤로").click();
  await peer.waitForURL(/memory$/);
  await btn(talk, "댓글 2").waitFor();
  assert.equal(await talk.getByText("여기도 구름이 예뻐요.").count(), 0);
  await btn(talk, "댓글 2").click();
  await talk.getByText("여기도 구름이 예뻐요.").waitFor();
  assert.equal(await talk.getByRole("listitem").count(), 2);
  assert.equal(new URL(peer.url()).pathname, "/memory");
  if (shots) { await talk.scrollIntoViewIfNeeded(); await talk.screenshot({ path: `${shots}/replies-open.png` }); }
  await btn(talk, "댓글 2").click();
  assert.equal(await talk.getByRole("listitem").count(), 0);
  await btn(talk, "댓글 2").click();
  await talk.getByRole("link", { name: "댓글 쓰기" }).click();
  await btn(peer, "직접 작성할게요").waitFor();
  await peer.locator("header").getByText("뒤로").click();
  await btn(peer, "댓글 쓰기").waitFor();
  await mine.getByRole("button", { name: /^댓글/ }).click();
  await mine.getByRole("link", { name: /내 이야기 보기/ }).click();
  await d.waitForURL(/posts\/\d+$/);
  await d.getByText("결혼하고 처음 살던 집이에요.").waitFor();
  await d.getByAltText("순자 님이 올린 사진").waitFor();
  // 사진을 누르면 화면 가득 커지고, 닫기나 뒤로 가기를 누르면 보던 글로 돌아온다
  const big = d.getByRole("dialog", { name: "사진 크게 보기" });
  for (const close of [() => btn(d, "닫기", true).click(), () => d.goBack(), () => d.keyboard.press("Escape")]) {
    await d.getByRole("button", { name: /크게 보기/ }).click();
    const [box, view] = [await big.boundingBox(), d.viewportSize()];
    assert.deepEqual([box.width, box.height], [view.width, view.height]);
    await close();
    await big.waitFor({ state: "detached" });
    assert.match(d.url(), /posts\/\d+$/);
  }
  await btn(d, "이 이야기 지우기").click();
  await btn(d, "지울게요", true).click();
  await d.waitForURL(/memory/);
  ok("이야기방에 이야기와 사진 올리고 지우기, 오늘의 이야깃거리");
}

// 실제 인식 서버 대신, 정해진 말을 돌려주는 가짜 인식기로 화면 흐름을 확인한다.
export async function dictation() {
  const v = await open(4);
  await listen(v, ["어 요즘 잠이 잘 안 와요", "잠이 다들 어떻게 하세요"]);
  await v.goto("/memory");
  await v.getByRole("article").first().waitFor();
  await btn(v, "글쓰기").click();
  await btn(v, "사진 없이 쓰기").click();
  await btn(v, "눌러서 말로 쓰기").click();
  // 처음 한 번만 동의를 여쭙는다. 이야기방 이야기는 AI에 보내지 않는다
  await v.getByText("브라우저 회사의 서버로").waitFor();
  assert.equal(await v.getByText("AI 회사(미국 구글)").count(), 0);
  assert.equal((await v.request.post("/api/ai/tidy", { data: { text: "잠", letter: true } })).status(), 403);
  await shot(v, "speech-consent");
  await btn(v, "동의하고 말하기").click();
  await v.getByText("어 요즘 잠이 잘 안 와요 잠이 다들 어떻게 하세요").waitFor();
  await shot(v, "speech-live");
  await btn(v, "다 말했어요").click();
  await v.getByText("이렇게 적었어요").waitFor();
  const box = v.getByRole("textbox");
  assert.equal(await box.inputValue(), "어 요즘 잠이 잘 안 와요 잠이 다들 어떻게 하세요");
  await v.evaluate(() => window.say.push("낮잠은 안 자요"));
  await btn(v, "이어서 말하기").click();
  await v.getByText("낮잠은 안 자요").waitFor();
  await btn(v, "다 말했어요").click();
  await v.getByText("이렇게 적었어요").waitFor();
  assert.equal(await box.inputValue(), "어 요즘 잠이 잘 안 와요 잠이 다들 어떻게 하세요 낮잠은 안 자요"); // 처음 말씀에 이어 붙인다
  await shot(v, "speech-done");
  await btn(v, "다음: 확인하기", true).click();
  await btn(v, "일상", true).click();
  await btn(v, "이야기 올리기", true).click();
  await v.getByRole("article").filter({ hasText: "낮잠은 안 자요" }).waitFor();
  assert.equal(ai.asked.length, 0);
  // 친구 요청은 목록의 카드가 아니라 글이나 이웃 화면에서 한다
  const flower = (await (await v.request.get("/api/memory")).json()).posts.find((p) => p.text?.includes("베란다 화분")).id;
  await v.goto(`/posts/${flower}`);
  const post = v.getByRole("article").filter({ hasText: "베란다 화분" });
  const befriend = post.getByRole("button", { name: "친구 요청하기" });
  // 뒤로와 휴대폰 뒤로 가기는 열린 인사말 칸만 닫는다
  for (const leave of [() => v.locator("header").getByText("뒤로").click(), () => v.evaluate(() => history.back())]) {
    await befriend.click();
    await post.getByText("님께 보낼 인사").waitFor();
    await leave();
    await befriend.waitFor();
    assert.equal(new URL(v.url()).pathname, `/posts/${flower}`);
  }
  await befriend.click();
  // 인사도 말로 쓸 수 있고, 글로 바꾸기만 하며 AI에는 보내지 않는다
  await v.evaluate(() => window.say.splice(0, 9, "반갑습니다"));
  await post.getByRole("button", { name: "눌러서 말하기" }).click();
  await post.getByText("반갑습니다").waitFor();
  await post.getByRole("button", { name: "다 말했어요" }).click();
  await post.getByText("이렇게 적었어요").waitFor();
  assert.equal(await post.getByRole("textbox").inputValue(), "반갑습니다");
  assert.equal(ai.asked.length, 0);
  await shot(v, "greet-voice");
  await post.getByRole("button", { name: "직접 고칠게요" }).click();
  await post.getByRole("textbox").fill("저도 꽃을 키워요. 이야기 나눠요.");
  await shot(v, "memory-friend");
  await post.getByRole("button", { name: "친구 요청 보내기" }).click();
  await post.getByText("말순 님께 친구 요청을 보냈어요.").waitFor();
  ok("이야기방 글에서 글쓴이에게 친구 요청");
  // 듣는 도중에 직접 쓰기로 바꿔도 하신 말씀이 남고, 못 들었을 때 오류를 띄우지 않는다
  await v.goto("/memory");
  await v.evaluate(() => window.say.splice(0, 9, "먼저 전화해요"));
  await btn(v, "글쓰기").click();
  await btn(v, "사진 없이 쓰기").click();
  await btn(v, "눌러서 말로 쓰기").click();
  await v.getByText("듣고 있어요").waitFor();
  await v.getByText("먼저 전화해요").waitFor();
  await shot(v, "answer-live");
  await btn(v, "직접 작성할게요").click();
  assert.equal(await box.inputValue(), "먼저 전화해요");
  await box.fill("먼저 전화해요. 그러면 풀려요.");
  await btn(v, "다음: 확인하기", true).click();
  await btn(v, "일상", true).click();
  await btn(v, "이야기 올리기", true).click();
  await v.getByRole("article").filter({ hasText: "그러면 풀려요." }).waitFor();
  await v.evaluate(() => window.say.splice(0, 9));
  await btn(v, "글쓰기").click();
  await btn(v, "사진 없이 쓰기").click();
  await btn(v, "눌러서 말로 쓰기").click();
  await v.getByText("듣고 있어요").waitFor();
  await btn(v, "직접 작성할게요").click();
  await box.waitFor();
  assert.equal(await v.getByRole("alert").filter({ hasText: "듣지 못했어요" }).count(), 0);
  await v.goto(`/posts/${flower}`);
  await btn(v, "댓글 쓰기").click();
  await btn(v, "직접 작성할게요").waitFor();
  assert.equal(await btn(v, "목소리 그대로 올리기").count(), 0);
  await btn(v, "직접 작성할게요").click();
  await v.getByRole("textbox").fill("저희 집 베란다에는 제라늄이 있어요.");
  await btn(v, "댓글 올리기").click();
  await v.getByText("제라늄이 있어요").first().waitFor();
  ok("말로 이야기 쓰기(쉬었다 이어 말해도 합쳐짐), AI에는 보내지 않음, 직접 작성으로 답장");
}
