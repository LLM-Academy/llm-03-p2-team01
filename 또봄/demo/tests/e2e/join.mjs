// [가입] 다섯 질문, 본인 확인
import assert from "node:assert/strict";
import { open, btn, shot, ok, ai, browser } from "./kit.mjs";

export async function join() {
  const n = await open(0);
  // 질문을 읽으면 곧 끝난 것으로 하고, 말은 window.say에 넣을 때 들린다
  await n.addInitScript(() => {
    window.read = []; window.say = [];
    speechSynthesis.speak = (u) => { window.read.push(u.text); setTimeout(() => u.onend?.(), 60); };
    window.SpeechRecognition = window.webkitSpeechRecognition = class {
      start() { this.t = setInterval(() => { const t = window.say.shift(); if (t) { clearInterval(this.t); this.onresult({ results: [{ isFinal: true, 0: { transcript: t } }] }); } }, 30); }
      stop() { clearInterval(this.t); this.onend(); }
      abort() { clearInterval(this.t); }
    };
  });
  await n.goto("/onboarding");
  const tell = (said) => n.evaluate((t) => window.say.push(t), said);
  const reply = async (said) => { await tell(said); await n.getByText(said, { exact: true }).waitFor(); await btn(n, "다음", true).click(); };
  const asks = (k) => n.getByText(`질문 ${k} / 5`).waitFor();
  const spoken = () => n.evaluate(() => window.read);
  // 첫 질문은 나이다. 큰 칸 두 개 중에서 누르고, 네를 누르면 바로 별명으로 간다
  const box = (name) => n.getByRole("button", { name, exact: true });
  await asks(1);
  for (const name of ["네", "아니요"]) assert.ok((await box(name).boundingBox()).height >= 150);
  await shot(n, "onboarding-age");
  await box("아니요").click();
  await n.getByText("만 65세 이상 어르신을 위한 곳").waitFor();
  assert.deepEqual(await spoken(), []); // 네를 누르기 전에는 읽지도 듣지도 않는다
  await box("네").click();
  await asks(2);
  // 말로 할지 글로 할지 고르지 않는다. 바로 묻고 들으며, 적는 칸도 함께 보인다
  await n.getByText("듣고 있어요").waitFor();
  await n.locator("#nick").waitFor();
  for (const name of ["시작하기", "직접 작성할게요"]) assert.equal(await btn(n, name).count(), 0);
  assert.equal(await n.getByText("동의").count(), 0); // 가입할 때는 동의를 묻지 않는다
  await shot(n, "onboarding");
  // 묻고, 듣고, 2초 조용하면 아무것도 누르지 않아도 다음 질문으로 간다
  await tell("박금자라고 불러 주세요");
  await n.getByText("박금자라고 불러 주세요", { exact: true }).waitFor();
  const from = Date.now();
  await shot(n, "onboarding-say");
  await asks(3);
  assert.ok(Date.now() - from > 1500 && Date.now() - from < 4000, `조용한 시간 ${Date.now() - from}ms`);
  assert.ok((await spoken())[0].includes("어떻게 불러 드릴까요"));
  // 앞으로 돌아가 나이를 다시 눌러도 적어 둔 별명은 남는다
  await n.evaluate(() => history.go(-2));
  await asks(1);
  assert.equal(await box("네").getAttribute("aria-pressed"), "true");
  await box("네").click();
  await asks(2);
  assert.equal(await n.locator("#nick").inputValue(), "박금자");
  // 칸을 누르면 마이크가 멈추고, 직접 고쳐 적은 뒤 다음을 누르면 이어서 소리로 묻는다
  await btn(n, "말하기", true).click();
  await n.getByText("듣고 있어요").waitFor();
  await n.locator("#nick").click();
  await btn(n, "말하기", true).waitFor();
  await n.locator("#nick").fill("박금자");
  await btn(n, "다음", true).click();
  await asks(3);
  assert.ok((await spoken()).at(-1).includes("어떤 것을 좋아하세요"));
  // 길게 말씀하셔도 AI가 분류로 나누고, 이상한 이름은 버린다
  assert.equal(ai.sorts.length, 0);
  // 좋아하는 것은 3초 기다린다
  const likes = "일요일마다 산에 가고 저녁에는 노래를 따라 불러요";
  await tell(likes);
  await n.getByText(likes, { exact: true }).waitFor();
  const since = Date.now();
  await asks(4);
  assert.ok(Date.now() - since > 2500 && Date.now() - since < 5500, `좋아하는 것의 조용한 시간 ${Date.now() - since}ms`);
  assert.ok((await spoken()).at(-1).startsWith("등산, 노래, 적어 두었어요.")); // 어떻게 적었는지 소리로 알려 드린다
  assert.ok(ai.sorts[0].systemInstruction.parts[0].text.includes("화초"));
  // 주소는 구까지만 남기며 AI에 보내지 않는다. 세 번 못 알아들으면 멈추고 버튼을 보여준다
  for (let k = 0; k < 3; k++) await reply("우리 집에 살지");
  await btn(n, "말하기", true).click();
  await reply("해운대구 우동 1408번지 살아요");
  await asks(5);
  assert.equal(ai.sorts.length, 1);
  // 휴대폰 뒤로 가기는 앞 질문으로 돌아가고 답은 남아 있다
  await n.evaluate(() => history.back());
  await asks(4);
  assert.equal(await n.locator("#gu").inputValue(), "해운대구");
  await shot(n, "onboarding-2");
  await btn(n, "다음", true).click();
  await asks(5);
  await reply("적적해서 이야기 나눌 사람이요");
  await n.getByText("마지막 확인").waitFor();
  assert.deepEqual(await n.locator("dl dd.break-all").allTextContents(), ["만 65세 이상", "박금자", "등산, 노래", "해운대구", "말벗, 낚시 친구"]);
  // 버튼은 둘뿐이고, 별명만 바꾸면 바로 마지막 화면으로 돌아온다
  assert.deepEqual(await n.locator("form button").allTextContents(), ["별명을 바꿀래요", "또봄 들어가기"]);
  assert.equal(await n.getByText("동의").count(), 0);
  await shot(n, "onboarding-5");
  await btn(n, "별명을 바꿀래요").click();
  await asks(2);
  await reply("박금자라고 불러 주세요");
  await n.getByText("마지막 확인").waitFor();
  await btn(n, "또봄 들어가기").click();
  // 별명이 겹치면 별명만 다시 여쭙는다
  await n.getByText("이미 있는 별명이에요").waitFor();
  await reply("해운대댁이라고 해 주세요");
  await n.getByText("마지막 확인").waitFor();
  await btn(n, "또봄 들어가기").click();
  await n.getByRole("link", { name: "게임방" }).waitFor();
  const { me } = await (await n.request.get("/api/session")).json();
  assert.deepEqual([me.nick, me.interests, me.relation, me.gu, me.showGu, me.recommend, me.speech], ["해운대댁", ["등산", "노래"], ["말벗", "낚시 친구"], "해운대구", false, false, false]);
  // 새 분류는 설정에서도 보이고 저장된다
  await n.goto("/settings");
  await n.getByText("내 정보 고치기").click();
  for (const t of ["등산", "낚시 친구"]) assert.equal(await btn(n, t).getAttribute("aria-pressed"), "true");
  for (const t of ["언제 이야기하기 좋으세요?", "나이대"]) assert.equal(await n.getByText(t).count(), 0);
  // 팝업에서 고치면 닫히고, 설정의 글에 바로 보인다
  await btn(n, "밥 친구").click();
  await btn(n, "저장하기").click();
  await n.getByRole("dialog").waitFor({ state: "detached" });
  await n.getByText("저장했어요.").waitFor();
  await n.getByText("말벗, 낚시 친구, 밥 친구", { exact: true }).waitFor();
  // 자녀 연락처 등록과 나의 인생 이야기까지 한 화면에 보인다
  await n.reload();
  const care = await n.getByRole("link", { name: "자녀 연락처 등록" }).boundingBox();
  const menu = await n.getByRole("navigation", { name: "주요 메뉴" }).boundingBox();
  const story = await n.getByRole("link", { name: "나의 인생 이야기" }).boundingBox();
  assert.ok(care.height >= 88 && story.height >= 88 && story.y + story.height <= menu.y, `자녀 연락처 칸 ${care.height}, 인생 이야기 칸 ${story.height}, 끝 ${story.y + story.height} / ${menu.y}`);
  // 두 칸의 크기와 그림, 글자의 시작 자리가 같다
  const [c, b] = await Promise.all(["자녀 연락처 등록", "나의 인생 이야기"].map((name) => n.getByRole("link", { name }).evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e.lastChild); return [e.getBoundingClientRect().width, e.getBoundingClientRect().height, e.querySelector("svg").getBoundingClientRect().left, r.getBoundingClientRect().left].map(Math.round); })));
  assert.deepEqual(b, c);
  await shot(n, "settings-390");
  ok("묻고 듣고 저절로 넘어가는 다섯 질문, 분류와 시·군·구, 가입");
  // 글을 쓰려고 하면 그때 동의와 본인 확인을 받는다. 읽는 것은 그냥 된다
  await n.goto("/memory");
  await btn(n, "글쓰기").click();
  await n.getByText("본인 확인이 한 번 필요해요").waitFor();
  await shot(n, "gate");
  await n.getByRole("link", { name: "본인 확인하기" }).click();
  await btn(n, "동의하고 계속하기").click();
  await n.getByText("두 가지에 동의하셔야").waitFor();
  await n.locator("#share").click();
  await n.locator("#card").click();
  await shot(n, "verify-agree");
  await btn(n, "동의하고 계속하기").click();
  await btn(n, "신분증 찍기").waitFor();
  await shot(n, "verify-guide");
  for (const size of ["", "250%"]) {
    await n.setViewportSize({ width: size ? 390 : 320, height: 700 });
    await n.evaluate((v) => { document.documentElement.style.fontSize = v; }, size);
    assert.ok(await n.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `본인 확인 화면 넘침 ${size}`);
  }
  await n.evaluate(() => { document.documentElement.style.fontSize = ""; });
  await n.setViewportSize({ width: 390, height: 844 });
  await btn(n, "신분증 찍기").click();
  await btn(n, "사진 찍기", true).click();
  // 가짜 카메라에는 시계 숫자가 떠서 번호로 볼 때도 있다. 어느 쪽이든 본인에게 보여주고 멈춘다
  await n.getByText(/번호를 찾지 못했어요|까맣게 가렸어요/).waitFor({ timeout: 30_000 });
  await btn(n, "다시 찍기").click();
  // 번호가 없는 사진은 직접 가리기 전에는 보낼 수 없다
  const art = await browser.newPage({ viewport: { width: 1200, height: 757 } });
  await art.setContent("<body style='background:#eef3ea'></body>");
  await n.locator("#id-photo").setInputFiles({ name: "blank.jpg", mimeType: "image/jpeg", buffer: await art.screenshot({ type: "jpeg" }) });
  await n.getByText("번호를 찾지 못했어요").waitFor({ timeout: 30_000 });
  assert.equal(await btn(n, "뒷자리가 안 보여요, 보내기").isDisabled(), true);
  await n.locator("canvas").click();
  assert.equal(await btn(n, "뒷자리가 안 보여요, 보내기").isDisabled(), false);
  await btn(n, "다시 찍기").click();
  // 뒷자리를 가리지 않은 사진은 기기에서 까맣게 지워서 보낸다
  await art.setContent(`<body style="margin:0;background:#eef3ea;font:54px sans-serif;color:#222"><div style="position:absolute;left:80px;top:60px"><b>주민등록증 견본</b><p>홍견본</p><p id="n" style="margin:0"><span>520101-</span><span id="back">2000000</span></p><p>부산광역시 견본구</p></div></body>`);
  const at = await art.locator("#back").boundingBox();
  const picture = await art.screenshot({ type: "jpeg" });
  await n.locator("#id-photo").setInputFiles({ name: "id.jpg", mimeType: "image/jpeg", buffer: picture });
  await n.getByText("뒷자리를 까맣게 가렸어요").waitFor({ timeout: 30_000 });
  await shot(n, "verify-look");
  await btn(n, "뒷자리가 안 보여요, 보내기").click();
  await n.getByText("신분증을 확인하고 있어요").first().waitFor();
  const boss = await open(9);
  await boss.goto("/admin");
  const row = boss.locator(".item").filter({ has: boss.getByAltText("뒷자리를 가린 신분증") });
  await row.waitFor();
  await shot(boss, "admin-id");
  const jpeg = await (await boss.request.get(await row.getByRole("img", { name: "뒷자리를 가린 신분증" }).getAttribute("src"))).body();
  // 서버에 저장된 사진에서 뒷자리 칸은 모두 까맣고 앞자리는 남아 있다
  const seen = await art.evaluate(async ({ b64, at }) => {
    const img = await createImageBitmap(await (await fetch(`data:image/jpeg;base64,${b64}`)).blob());
    const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
    const g = c.getContext("2d"); g.drawImage(img, 0, 0);
    const light = (x, y, w, h) => { const d = g.getImageData(x, y, w, h).data; let most = 0; for (let k = 0; k < d.length; k += 4) most = Math.max(most, d[k]); return most; };
    return { back: light(at.x + 2, at.y + 10, at.width - 2, at.height - 20), front: light(at.x - 190, at.y + 10, 150, at.height - 20) };
  }, { b64: jpeg.toString("base64"), at });
  assert.ok(seen.back < 60 && seen.front > 180, JSON.stringify(seen));
  await art.close();
  await row.getByRole("button", { name: "확인했어요" }).click();
  await n.getByText("본인 확인을 마쳤어요").waitFor({ timeout: 15_000 });
  await btn(n, "이어서 하기").click();
  await btn(n, "글쓰기").click();
  await btn(n, "사진 없이 쓰기").waitFor();
  // 견본으로 해 보면 저장하지 않고 바로 확인된다
  await n.request.delete("/api/me/id");
  await n.goto("/verify");
  await n.locator("#share").click(); await n.locator("#card").click(); await n.locator("#meet").click();
  await btn(n, "동의하고 계속하기").click();
  await btn(n, "견본 신분증으로 해 보기").click();
  await n.getByText("뒷자리를 까맣게 가렸어요").waitFor({ timeout: 30_000 });
  await btn(n, "뒷자리가 안 보여요, 보내기").click();
  await n.getByText("본인 확인을 마쳤어요").waitFor();
  ok("이웃과 이야기할 때만 동의와 신분증 확인, 뒷자리 지우기, 운영자 확인");
}
