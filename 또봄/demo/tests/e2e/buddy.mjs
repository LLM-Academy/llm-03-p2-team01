// [봄이와이야기하기]
import assert from "node:assert/strict";
import { open, btn, shot, shots, listen, ok, ai } from "./kit.mjs";

export async function buddy() {
  const g = await open(3);
  await listen(g, []);
  // 봄이의 말은 done()을 불러야 끝난다
  await g.addInitScript(() => { window.read = []; window.cut = 0; speechSynthesis.cancel = () => { window.cut++; }; speechSynthesis.speak = (u) => { window.read.push(u.text); window.done = () => u.onend(); }; });
  await g.addInitScript(() => {
    window.SpeechRecognition = window.webkitSpeechRecognition = class extends window.SpeechRecognition { start() { window.mic = this; super.start(); } };
    // 인식기가 세 번 이어서 아무 말도 못 듣는다
    window.silent = () => { for (let i = 0; i < 3; i++) { clearTimeout(window.mic.t); window.mic.onend(); } };
  });
  const HELLO = "반가워요, 봄이예요! 오늘은 어떻게 지내셨어요?";
  const heard = (text) => g.waitForFunction((t) => window.read.at(-1) === t, text);
  const push = (t) => g.evaluate((t) => { window.say.push(t); }, t);
  // 봄이가 말을 마치면 누르지 않아도 마이크가 켜진다
  const talk = async (said) => {
    await push(said);
    await g.evaluate(() => window.done());
    await g.getByText(said, { exact: true }).waitFor();
    await btn(g, "다 말했어요").click();
  };
  const reply = async (said) => { const t = `${said} 그러셨군요. 조금 더 들려주시겠어요?`; await g.getByText(t).waitFor(); await heard(t); };
  await g.goto("/");
  await g.getByRole("link", { name: /봄이와 이야기하기/ }).click();
  await g.getByText("AI 말동무 봄이").waitFor(); // 사람이 아니라 AI라고 늘 적어 둔다
  // 들어가면 소리로 먼저 인사한다. 말하기 버튼은 없다
  await heard(HELLO);
  assert.equal(await g.evaluate(() => window.cut), 0); // 첫 소리를 취소하면 크롬이 인사를 말하지 않는다
  assert.deepEqual((await g.locator("main button, main a, main textarea").allTextContents()), ["뒤로", "다시 듣기"]);
  assert.equal(await g.getByRole("navigation", { name: "주요 메뉴" }).count(), 0); // 하단 메뉴가 없다
  // 꽃이 잘리거나 대화 칸에 가리지 않는다. 그림에서 꽃은 가로 20~80%, 세로 23.6~44.5%에 있다
  for (const [width, height] of [[390, 844], [390, 660], [320, 568], [1280, 800], [430, 932]]) {
    await g.setViewportSize({ width, height });
    const [img, box, back] = await Promise.all([g.locator('img[src*="bomi-scene"]'), g.getByRole("region", { name: "대화" }), g.getByRole("link", { name: "뒤로" })].map((x) => x.boundingBox()));
    const top = img.y + img.height * 0.236, bottom = img.y + img.height * 0.445;
    assert.ok(top >= 0 && bottom <= box.y + 2, `${width}×${height} 꽃 ${top}~${bottom}, 대화 칸 ${box.y}`);
    // '뒤로'는 왼쪽 위에 있고, 그림은 화면 맨 아래까지 이어진다
    assert.ok(back.x < width / 2 && back.y >= 0 && back.y < 20 && back.height >= 70, `${width}×${height} 뒤로 ${JSON.stringify(back)}`);
    const end = await g.evaluate(() => document.querySelector(".page").getBoundingClientRect().bottom);
    assert.ok(Math.min(end, img.y + img.height) >= height - 1, `${width}×${height} 배경이 화면 아래까지 이어져야 한다`);
    if (shots) await g.screenshot({ path: `${shots}/buddy-nav-${width}x${height}.png` });
    const hi = await g.getByText(HELLO).boundingBox();
    assert.ok(hi.y + hi.height <= height, `${width}×${height} 화면에서 첫인사가 가린다`);
  }
  // 봄이는 줄기 밑동을 축으로 좌우 15도씩 흔들리고, 끝까지 기울어도 꽃이 옆으로 잘리지 않는다
  for (const [width, height] of [[390, 844], [320, 568], [430, 932], [1280, 800]]) {
    await g.setViewportSize({ width, height });
    const lean = await g.locator('img[src*="bomi-flower"]').evaluate((el) => {
      const [a] = el.getAnimations(), page = el.closest(".page").getBoundingClientRect(), box = el.parentElement.getBoundingClientRect();
      const [x, y] = getComputedStyle(el).transformOrigin.split(" ").map(parseFloat);
      a.pause();
      const seen = [3749.9, 1249.9].map((t) => { // 가운데에서 시작해 1.25초에 오른쪽 끝, 3.75초에 왼쪽 끝이다
        a.currentTime = t;
        const m = new DOMMatrix(getComputedStyle(el).transform);
        const at = (px, py) => { const p = m.transformPoint({ x: px * el.offsetWidth - x, y: py * el.offsetHeight - y }); return box.left + el.offsetLeft + x + p.x; };
        const mid = at(0.5, 0.387), r = 0.354 * el.offsetWidth;
        return { turn: Math.round(Math.atan2(m.b, m.a) * 180 / Math.PI), in: mid - r >= page.left && mid + r <= page.right };
      });
      return seen;
    });
    if (shots) await g.screenshot({ path: `${shots}/buddy-lean-${width}.png` });
    await g.locator('img[src*="bomi-flower"]').evaluate((el) => el.getAnimations()[0].play());
    assert.deepEqual(lean, [{ turn: -15, in: true }, { turn: 15, in: true }], `${width}×${height}`);
  }
  await g.setViewportSize({ width: 390, height: 844 });
  await shot(g, "buddy");
  assert.equal((await g.request.post("/api/ai/buddy", { data: { lines: [{ me: true, text: "안녕" }] } })).status(), 403);
  // 동의하기 전에는 마이크를 켜지 않고 안내를 먼저 보여준다
  await g.evaluate(() => window.done());
  await g.getByText("AI 회사(미국 구글)").waitFor();
  await g.getByText("브라우저 회사의 서버로").waitFor();
  await g.getByText("마이크가 저절로 켜져요").waitFor();
  await shot(g, "buddy-consent");
  assert.equal(ai.talks.length, 0);
  await push("오늘 시장에 다녀왔어요");
  await btn(g, "동의하고 이야기하기").click();
  await g.getByText("오늘 시장에 다녀왔어요").waitFor();
  await btn(g, "다 말했어요").click();
  await g.getByText("봄이가 생각하고 있어요").waitFor();
  await reply("오늘 시장에 다녀왔어요");
  await talk("두부를 샀지요.");
  await reply("두부를 샀지요.");
  assert.equal(await g.getByText("오늘 시장에 다녀왔어요").count(), 0); // 가장 최근에 주고받은 말만 보인다
  assert.deepEqual(ai.talks.at(-1).contents.map((m) => m.role), ["user", "model", "user"]);
  await shot(g, "buddy-talk");
  // 듣는 중에 '다시 듣기'를 누르면 마이크를 끄고 들려준 뒤 다시 켠다
  await g.evaluate(() => window.done());
  await g.getByText("지금 말씀하세요").waitFor();
  const before = await g.evaluate(() => window.read.length);
  await btn(g, "다시 듣기").click();
  await g.waitForFunction((n) => window.read.length > n, before);
  assert.equal(await g.getByText("지금 말씀하세요").count(), 0);
  // 말씀이 없으면 두 번 다시 말을 걸고, 그래도 없으면 마이크를 끈다. '다시 듣기'로 이어 간다
  const asks = ai.talks.length;
  for (const words of ["다시 말씀드릴게요. 두부를 샀지요. 그러셨군요. 조금 더 들려주시겠어요?", "천천히 생각하셔도 돼요. 듣고 있을게요.", null]) {
    await g.evaluate(() => window.done());
    await g.getByText("지금 말씀하세요").waitFor();
    await g.evaluate(() => window.silent());
    if (words) await heard(words);
  }
  await g.getByText("마이크를 끌게요").waitFor();
  assert.equal(await g.getByText("지금 말씀하세요").count(), 0);
  assert.equal(ai.talks.length, asks);
  await shot(g, "buddy-rest");
  await btn(g, "다시 듣기").click();
  await heard("두부를 샀지요. 그러셨군요. 조금 더 들려주시겠어요?");
  // '다 말했어요'를 누르지 않아도 2초 조용하면 대답한다. 그 전에는 끊지 않는다
  await push("국을 끓였어요.");
  await g.evaluate(() => window.done());
  await g.getByText("국을 끓였어요.", { exact: true }).waitFor();
  const end = await btn(g, "다 말했어요").boundingBox();
  assert.ok(end.y + end.height <= g.viewportSize().height, "듣는 칸의 버튼이 화면 안에 보여야 한다");
  await g.waitForTimeout(1000);
  assert.equal(await btn(g, "다 말했어요").count(), 1);
  await reply("국을 끓였어요.");
  // 잘못 알아들은 마지막 말은 다시 말하면 그 대답과 함께 바뀐다
  await shot(g, "buddy-redo");
  await push("죽을 끓였어요.");
  await btn(g, "다시 말하기").click();
  await g.getByText("죽을 끓였어요.", { exact: true }).waitFor();
  await btn(g, "다 말했어요").click();
  await reply("죽을 끓였어요.");
  assert.equal(await g.getByText("국을 끓였어요.").count(), 0);
  assert.equal(ai.talks.at(-1).contents.at(-1).parts[0].text, "죽을 끓였어요.");
  // 긴 말씀은 잘렸다고 알린다. 480자가 넘으면 스스로 마친다
  await push("가".repeat(490));
  await g.evaluate(() => window.done());
  await g.getByText("여기까지만 전했어요").waitFor();
  await g.waitForFunction(() => window.read.at(-1).startsWith("가가"));
  // AI가 안 될 때는 지어낸 대답 없이 알리고, 급한 말씀에는 도움 전화를 보여준다
  ai.asleep = true;
  await talk("살기 싫어요");
  await g.getByText("봄이가 쉬고 있어요").waitFor();
  assert.equal(await g.getByRole("link", { name: "109에 전화하기" }).getAttribute("href"), "tel:109");
  await shot(g, "buddy-help");
  ai.asleep = false;
  await btn(g, "다시 물어보기").click();
  await reply("살기 싫어요");
  // 도움 전화를 보여주면 마이크를 저절로 켜지 않는다. '다시 듣기'를 누르면 이어 간다
  await g.evaluate(() => window.done());
  await g.getByText("이어서 이야기하시려면").waitFor();
  const told = await g.evaluate(() => window.read.length);
  await btn(g, "다시 듣기").click();
  await g.waitForFunction((n) => window.read.length > n, told);
  await push("죽고 싶고 숨도 못 쉬겠어");
  await g.evaluate(() => window.done());
  await btn(g, "다 말했어요").click();
  // 몸도 급하면 119가 109보다 먼저 나온다
  await g.getByRole("link", { name: "119에 전화하기" }).waitFor();
  assert.deepEqual(await g.locator("a[href^='tel:']").evaluateAll((a) => a.map((x) => x.getAttribute("href"))), ["tel:119", "tel:109"]);
  await shot(g, "buddy-both");
  // 검사 도구가 화면을 읽으면 이미 누른 것으로 표시되어, 새로 고친 뒤의 '누르기 전' 상태를 따로 만든다
  await g.addInitScript(() => Object.defineProperty(Navigator.prototype, "userActivation", { get: () => ({ hasBeenActive: false }) }));
  await g.reload();
  await g.getByText("오늘은 어떻게 지내셨어요?").waitFor();
  assert.equal(await g.getByText("두부를 샀지요.").count(), 0); // 남기지 않는다
  // 새로 고치면 브라우저가 소리를 막으므로, 화면을 처음 누를 때 인사한다
  await g.getByText("화면을 한 번 누르시면").waitFor();
  assert.deepEqual(await g.evaluate(() => window.read), []);
  await g.getByText(HELLO).click();
  await heard(HELLO);
  await book();
  // 손님에게는 발표용 데모(idOff)에서도 동의를 먼저 받고, 그 전에는 마이크를 켜지 않는다
  const v = await open(0);
  await listen(v, ["국수를 먹었어요"]);
  await v.addInitScript(() => {
    window.mics = 0;
    window.SpeechRecognition = window.webkitSpeechRecognition = class extends window.SpeechRecognition { start() { window.mics++; super.start(); } };
    speechSynthesis.speak = (u) => setTimeout(() => u.onend?.(), 100);
  });
  await v.route("**/api/session", async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, json: { ...(await res.json()), idOff: true } }); });
  await v.goto("/");
  await v.getByRole("link", { name: /봄이와 이야기하기/ }).click();
  await v.getByText("AI 회사(미국 구글)").waitFor();
  assert.equal(await v.evaluate(() => window.mics), 0);
  // 맨 윗줄이 없고, 안내의 제목이 '뒤로'에 가리지 않으며, 보통 크기의 화면에서는 버튼까지 한 번에 보인다
  const seen = () => Promise.all([v.getByRole("heading", { name: "이야기하기 전에 알려 드려요" }), btn(v, "다음에 할게요"), v.getByRole("link", { name: "뒤로" })].map((x) => x.boundingBox()));
  const [title, later, back] = await seen();
  assert.equal(await v.locator("header").count(), 0);
  assert.ok(title.y >= back.y + back.height, `제목 ${title.y}, 뒤로 ${back.y + back.height}`);
  assert.ok(later.y + later.height <= 844, `버튼 ${later.y + later.height}`);
  await shot(v, "buddy-guest-consent");
  if (shots) await v.screenshot({ path: `${shots}/guest-844.png` });
  await v.setViewportSize({ width: 360, height: 640 });
  await v.goto("/");
  await v.getByRole("link", { name: /봄이와 이야기하기/ }).click();
  await v.getByText("AI 회사(미국 구글)").waitFor();
  await v.waitForTimeout(300);
  const [title2, , back2] = await seen();
  assert.ok(title2.y >= back2.y + back2.height && title2.y < 200, `낮은 화면의 제목 ${title2.y}`);
  if (shots) await v.screenshot({ path: `${shots}/guest-640.png` });
  await btn(v, "동의하고 이야기하기").click();
  await v.getByText("국수를 먹었어요", { exact: true }).waitFor();
  await btn(v, "다 말했어요").click();
  await v.getByText("국수를 먹었어요 그러셨군요.").waitFor();
  // '뒤로'를 누르면 홈으로 가고, 휴대폰 뒤로 가기로 대화 화면이 다시 열리지 않는다
  await v.getByRole("link", { name: "뒤로" }).click();
  await v.waitForURL((u) => u.pathname === "/");
  await v.getByRole("navigation", { name: "주요 메뉴" }).waitFor();
  await v.evaluate(() => history.back());
  await v.waitForTimeout(500);
  assert.equal(new URL(v.url()).pathname, "/");
  ok("AI 캐릭터와 동의 후 말로 대화, 안 될 때 안내, 도움 전화");
  await sound();
}

// 구글 음성이 되면 기기 음성을 쓰지 않고, 다 읽으면 마이크가 켜진다. 안 될 때 기기 음성으로 읽는 것은 다른 검사가 모두 확인한다
async function sound() {
  const g = await open(3);
  await listen(g, []);
  await g.addInitScript(() => { window.read = []; speechSynthesis.speak = (u) => { if (u.text.trim()) window.read.push(u.text); }; });
  ai.voice = true;
  await g.goto("/");
  await g.getByRole("link", { name: /봄이와 이야기하기/ }).click();
  await g.getByText("지금 말씀하세요").waitFor();
  assert.match(ai.voices[0].input.text, /반가워요, 봄이예요!/);
  await g.goto("/scam");
  const n = ai.voices.length;
  await btn(g, "듣기").click();
  await btn(g, "멈추기").waitFor();
  await g.waitForFunction(() => ![...document.querySelectorAll("button")].some((b) => b.textContent.includes("멈추기"))); // 다 읽으면 버튼이 돌아온다
  const m = ai.voices.length;
  assert.ok(m > n);
  await btn(g, "듣기").click(); // 다시 들으면 받아 둔 소리를 쓴다
  await btn(g, "멈추기").waitFor();
  assert.equal(ai.voices.length, m);
  assert.deepEqual(await g.evaluate(() => window.read), []);
  ai.voice = false;
  await g.context().close();
  ok("구글 음성으로 읽고 마이크로 이어 가기, 다시 듣기");
}

// 살아온 이야기를 들려주면 책에 남길지 묻고, 적은 글을 확인한 뒤에만 남긴다. 자녀에게 보여줄 이야기도 본인이 고른다
async function book() {
  const g = await open(4);
  const lefts = () => ai.talks.filter((t) => t.systemInstruction.parts[0].text.includes("아직 듣지 못한 것부터")).map((t) => /여쭤본다: (.*?)\. 이 이름/.exec(t.systemInstruction.parts[0].text)[1]);
  await listen(g, ["어릴 때 영도에 살았어요"]);
  await g.addInitScript(() => { window.read = []; speechSynthesis.speak = (u) => { window.read.push(u.text); setTimeout(() => u.onend?.(), 100); }; });
  await g.goto("/");
  await g.getByRole("link", { name: /봄이와 이야기하기/ }).click();
  await btn(g, "동의하고 이야기하기").click();
  await g.getByText("어릴 때 영도에 살았어요", { exact: true }).waitFor();
  await btn(g, "다 말했어요").click();
  await g.getByText("인생 이야기’에 남길까요?").waitFor();
  await g.waitForFunction(() => /그러셨군요\. 들려주신 말씀은 .*드려요\. 조금 더 들려주시겠어요\?$/.test(window.read.find((t) => t.includes("인생 이야기")) ?? ""));
  await shot(g, "book-offer");
  await g.getByText("지금 말씀하세요").waitFor(); // 여쭤보는 동안에도 대화를 이어 갈 수 있다
  await g.waitForTimeout(300);
  const name = await g.getByText("AI 말동무 봄이").boundingBox();
  assert.ok(name.y >= 0, `AI 말동무 ${name.y}`); // AI라는 표시가 화면 위로 밀려나지 않는다
  if (shots) await g.screenshot({ path: `${shots}/book-offer-view.png` });
  assert.equal((await (await g.request.get("/api/book")).json()).page, null);
  await btn(g, "인생 이야기에 남기기").click();
  await g.getByText("아직 남기지 않았어요").waitFor();
  await shot(g, "book-draft");
  assert.match(ai.books.at(-1).contents[0].parts[0].text, /어르신: 어릴 때 영도에 살았어요/);
  assert.equal((await (await g.request.get("/api/book")).json()).page, null); // 확인하기 전에는 저장하지 않는다
  await g.evaluate(() => { window.say.push("바다에서 놀았어요"); }); // 마이크가 꺼져 있을 때 넣어, 남긴 뒤에 켜진 마이크가 듣는다
  await btn(g, "이대로 남기기").click();
  // 남긴 뒤에는 봄이가 알려 주고 대화를 이어 간다
  await g.waitForFunction(() => window.read.at(-1).startsWith("인생 이야기에 남겼어요"));
  await g.getByText("바다에서 놀았어요", { exact: true }).waitFor();
  assert.equal(await g.getByText("인생 이야기’에 남길까요?").count(), 0);
  await btn(g, "다 말했어요").click();
  await g.getByText("바다에서 놀았어요 그러셨군요.").waitFor();
  await g.goto("/settings");
  await g.getByRole("link", { name: "나의 인생 이야기" }).click();
  // 누르면 뒤로 버튼과 제목 없이 정리한 글이 바로 나온다
  const text = g.getByText("저는 바다를 보면 마음이 놓여요.");
  await text.waitFor();
  assert.equal(await g.locator("header").count(), 0);
  await shot(g, "book");
  // 이미 담긴 생각은 봄이가 여쭤볼 것에서 빠지고, 적어 둔 글은 대화에 보내지 않는다
  assert.ok(lefts().some((l) => l.startsWith("소중히 여기는 것")) && lefts().at(-1).startsWith("지키며 살아온 것"), lefts().join(" | "));
  assert.ok(ai.talks.every((t) => !JSON.stringify(t).includes("마음이 놓여요")));
  const manage = () => btn(g, "지우기·자녀에게 보여주기").click();
  await manage();
  await g.getByText("지금은 나만 볼 수 있어요.").waitFor();
  await btn(g, "자녀가 볼 화면 미리보기").click();
  await g.getByText("아직 자녀에게 보여주기를 고르지").waitFor();
  await g.goBack();
  await manage();
  await btn(g, "자녀에게 보여줄게요").click();
  await g.getByText("보여주기로 고르셨어요").waitFor();
  await shot(g, "book-manage");
  await btn(g, "자녀가 볼 화면 미리보기").click();
  await g.getByText("자녀에게 실제로 보내지 않아요").waitFor();
  await text.waitFor();
  await g.goBack();
  await manage();
  await btn(g, "인생 이야기 지우기").click();
  await btn(g, "지울게요").click();
  await g.getByText("아직 정리한 이야기가 없어요").waitFor();
  const k = await open(1);
  await k.goto("/book");
  await k.getByText("밥 한 끼 같이 먹는 일").waitFor();
  await shot(k, "book-sample");
  ok("살아온 이야기를 확인하고 인생 이야기에 남기기, 자녀에게 보여줄 이야기 고르기, 지우기");
}
