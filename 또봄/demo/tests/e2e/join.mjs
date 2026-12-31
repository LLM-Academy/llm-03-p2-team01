// [가입] 다섯 질문, 본인 확인
import assert from "node:assert/strict";
import { open, btn, shot, ok, ai, browser } from "./kit.mjs";

// 질문을 읽으면 곧 끝난 것으로 하고, 말은 tell로 넣을 때 들린다.
export const talker = (p) => p.addInitScript(() => {
  window.read = []; window.say = [];
  speechSynthesis.speak = (u) => { window.read.push(u.text); setTimeout(() => u.onend?.(), u.text.includes("어서 오세요") ? 2000 : 60); }; // 환영 인사가 끝나면 홈으로 가므로 볼 시간을 둔다
  window.SpeechRecognition = window.webkitSpeechRecognition = class {
    start() { this.onstart?.(); this.t = setInterval(() => { const t = window.say.shift(); if (t) { clearInterval(this.t); this.onresult({ results: [{ isFinal: true, 0: { transcript: t } }] }); } }, 30); }
    stop() { clearInterval(this.t); this.onend(); }
    abort() { clearInterval(this.t); }
  };
});
// 듣고 있을 때 말씀드리고, 조용해져 저절로 넘어갈 때까지 기다린다. 누르는 것은 없다
export const tell = async (p, said) => {
  await p.getByText("지금 말씀하세요").waitFor();
  // 시연용 버튼 하나만 첫 질문에 있고, 대화에는 누르거나 적는 것이 없다
  const first = await p.getByRole("heading", { name: "만 65세 이상이세요?" }).count();
  assert.deepEqual(await p.locator("main").locator("button, a, input, select, textarea, summary").allTextContents(), first ? ["가상 회원으로 보기"] : []);
  await p.evaluate((t) => window.say.push(t), said);
  await p.getByText(said, { exact: true }).waitFor();
  await p.getByText(said, { exact: true }).waitFor({ state: "detached" });
};

export async function join() {
  const n = await open(0);
  await talker(n);
  await n.goto("/onboarding");
  const say = (said) => tell(n, said);
  const asks = (k) => n.getByRole("heading", { name: ["만 65세 이상이세요?", "평소에 불리는 별명이 있으세요?", "어떤 것을 좋아하세요?", "어디에 사세요?", "어떤 친구를 만나고 싶으세요?"][k - 1] }).waitFor();
  const spoken = () => n.evaluate(() => window.read);
  // 들어오면 누르지 않아도 봄이가 인사하고 첫 질문(나이)을 여쭙고 듣는다
  const tap = () => n.getByRole("heading", { level: 1 }).click();
  await asks(1);
  await n.getByText("AI 말동무 봄이").waitFor();
  await n.getByText("지금 말씀하세요").waitFor();
  assert.ok((await spoken())[0].startsWith("반가워요, 봄이예요!"));
  assert.equal(await n.getByText(/질문 \d|가입/).count(), 0); // 가입 절차처럼 보이지 않는다
  await n.getByText("예: “예” 또는 “아니요”").waitFor();
  await shot(n, "onboarding-age");
  // 다시 들려 달라고 하시면 다시 묻는다
  await say("뭐라고요?");
  await n.waitForFunction(() => window.read.length === 2);
  // 아니라고 알아들으면 까닭을 알리고, 잘못 들었으면 말로 고치시게 다시 듣는다
  await say("아니요");
  await n.getByText("제가 잘못 들었으면").waitFor();
  await say("네, 일흔둘이에요");
  await asks(2);
  assert.equal(await n.getByText("동의").count(), 0); // 가입할 때는 동의를 묻지 않는다
  await shot(n, "onboarding");
  // 별명이 없다고 하시거나 있다고만 하시면 이어서 여쭙는다
  await say("없어요");
  await n.getByRole("heading", { name: /그럼 제가 뭐라고 불러 드릴까요/ }).waitFor();
  await say("네, 있어요");
  await n.getByRole("heading", { name: "좋아요! 뭐라고 불리세요?" }).waitFor();
  // 묻고, 듣고, 2초 조용하면 다음 질문으로 간다
  const from = Date.now();
  await say("박금자라고 불러 주세요");
  await asks(3);
  assert.ok(Date.now() - from > 1500 && Date.now() - from < 4500, `조용한 시간 ${Date.now() - from}ms`);
  await n.getByText("박금자 님, 반가워요.").waitFor(); // 들은 말에 봄이가 답하고 다음을 묻는다
  // 봄이가 잘못 알아들었으면 이야기하다가 바로 고친다
  await say("별명이 틀렸어요");
  await asks(2);
  await say("박금자라고 불러 주세요");
  await asks(3);
  // 길게 말씀하셔도 AI가 분류로 나누고, 이상한 이름은 버린다. 좋아하는 것은 3초 기다린다
  assert.equal(ai.sorts.length, 0);
  const since = Date.now();
  await say("일요일마다 산에 가고 저녁에는 노래를 따라 불러요");
  await asks(4);
  assert.ok(Date.now() - since > 2500 && Date.now() - since < 5500, `좋아하는 것의 조용한 시간 ${Date.now() - since}ms`);
  await n.waitForFunction(() => window.read.at(-1)?.startsWith("등산, 노래, 적어 두었어요.")); // 어떻게 적었는지 소리로 알려 드린다. 소리는 글보다 조금 늦게 나온다
  assert.ok(ai.sorts[0].systemInstruction.parts[0].text.includes("화초"));
  // 주소는 구까지만 남기며 AI에 보내지 않는다. 세 번 못 알아들으면 마이크를 끄고, 화면을 누르시면 다시 여쭙는다
  for (let k = 0; k < 3; k++) await say("우리 집에 살지");
  await n.getByText("화면을 한 번 누르시면 다시").waitFor();
  assert.equal(await n.getByText("지금 말씀하세요").count(), 0);
  await tap();
  await say("해운대구 우동 1408번지 살아요");
  await asks(5);
  assert.equal(ai.sorts.length, 1);
  // 휴대폰 뒤로 가기는 앞 질문으로 돌아간다. 화면을 누르시면 다시 여쭙고, 답하시면 남은 질문으로 간다
  await n.evaluate(() => history.back());
  await asks(4);
  await tap();
  await say("해운대구요");
  await asks(5);
  await say("적적해서 이야기 나눌 사람이요");
  // 마지막으로 바깥에 보관해도 될지 여쭙는다. 무엇을 어디에 언제까지 두는지 보여주고, 분명하지 않으면 다시 여쭙는다
  await n.getByRole("heading", { name: "말씀을 보관해 둘까요?" }).waitFor();
  for (const t of ["외부 보관 서비스(Supabase)", "떠나시거나 설정에서 그만두실 때까지"]) await n.getByText(t).waitFor();
  await n.getByText("지금 말씀하세요").waitFor();
  // 작은 휴대전화에서도 내리지 않고 처음부터 끝까지 보인다
  for (const height of [667, 844]) {
    await n.setViewportSize({ width: 390, height });
    await n.evaluate(() => scrollTo(0, 0));
    const last = await n.getByText("예: “예” 또는 “아니요”").boundingBox();
    assert.ok(last.y + last.height <= height, `보관 동의 끝 ${last.y + last.height} / ${height}`);
    await shot(n, `onboarding-keep-${height}`);
  }
  assert.deepEqual([(await spoken()).at(-1).includes("싫다고 하셔도 그대로 쓰실 수 있어요"), ai.stored.members.length], [true, 0]); // 답하시기 전에는 보내지 않는다
  await say("글쎄요");
  await n.getByText("보관해도 되면 “예”").waitFor();
  await say("네, 그러세요");
  // 다섯 가지를 다 들으면 따로 확인하지 않고 들어간다. 같은 별명이 있으면 번호를 붙이고 알려 드린다
  await n.getByText("박금자2 님, 어서 오세요! 같은 별명을 쓰시는 분이 계셔서").waitFor();
  await shot(n, "onboarding-5");
  await n.waitForFunction(() => window.read.at(-1)?.includes("말씀은 잘 보관해 둘게요"));
  await n.getByRole("link", { name: "놀이방" }).waitFor();
  const { me } = await (await n.request.get("/api/session")).json();
  assert.deepEqual([me.nick, me.interests, me.relation, me.gu, me.showGu, me.recommend, me.speech], ["박금자2", ["등산", "노래"], ["말벗", "낚시 친구"], "해운대구", false, false, false]);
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
  // 자녀 안부 알림과 나의 인생 이야기까지 한 화면에 보인다
  await n.reload();
  const care = await n.getByRole("link", { name: "자녀 안부 알림" }).boundingBox();
  const menu = await n.getByRole("navigation", { name: "주요 메뉴" }).boundingBox();
  const story = await n.getByRole("link", { name: "나의 인생 이야기" }).boundingBox();
  assert.ok(care.height === 70 && story.height === 70 && story.y + story.height <= menu.y, `자녀 연락처 칸 ${care.height}, 인생 이야기 칸 ${story.height}, 끝 ${story.y + story.height} / ${menu.y}`);
  // 두 칸의 크기와 그림, 글자의 시작 자리가 같다
  const [c, b] = await Promise.all(["자녀 안부 알림", "나의 인생 이야기"].map((name) => n.getByRole("link", { name }).evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e.lastChild); return [e.getBoundingClientRect().width, e.getBoundingClientRect().height, e.querySelector("svg").getBoundingClientRect().left, r.getBoundingClientRect().left].map(Math.round); })));
  assert.deepEqual(b, c);
  await shot(n, "settings-390");
  // 보관을 그만두면 바깥에 둔 것이 지워지고, 다시 켤 수 있다
  const far = () => ai.stored.members.filter((r) => r.id === me.id).length;
  assert.deepEqual([me.store, far()], [true, 1]);
  await n.getByText("정보 보관", { exact: true }).click();
  await btn(n, "보관 그만두기").click();
  await btn(n, "지울게요").click();
  await btn(n, "동의하고 보관하기").waitFor();
  assert.equal(far(), 0);
  await btn(n, "동의하고 보관하기").click();
  await btn(n, "보관 그만두기").waitFor();
  assert.equal(far(), 1);
  // 주소로 바로 열면 마이크가 켜져 있을 때만 소리가 난다. 마이크부터 열어 누르지 않아도 인사와 질문을 읽는다
  const l = await open(0);
  await talker(l);
  await l.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "userActivation", { get: () => ({ hasBeenActive: false }) });
    const [speak, ask] = [speechSynthesis.speak, navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)];
    window.tracks = [];
    navigator.mediaDevices.getUserMedia = async (x) => { const s = await ask(x); window.tracks.push(...s.getTracks()); (window.echo ??= []).push(x.audio.echoCancellation); return s; };
    window.live = () => window.tracks.filter((t) => t.readyState === "live").length;
    speechSynthesis.speak = (u) => { if (window.live()) speak(u); else setTimeout(() => u.onerror?.(), 5); };
  });
  await l.goto("/onboarding");
  await tell(l, "예");
  await l.getByRole("heading", { name: "평소에 불리는 별명이 있으세요?" }).waitFor();
  await l.getByText("지금 말씀하세요").waitFor();
  const aloud = await l.evaluate(() => window.read);
  assert.ok(aloud.length === 2 && aloud[0].startsWith("반가워요, 봄이예요!") && aloud[1].includes("별명"), aloud.join(" / "));
  assert.equal(await l.evaluate(() => window.live()), 1); // 하나만 열어 두고 이어 쓴다
  assert.deepEqual(await l.evaluate(() => window.echo), [false]); // 안드로이드가 통화 상태로 바뀌어 음량 버튼이 통화 음량을 조절하지 않게 한다
  await l.context().close();
  // 브라우저가 끝까지 소리를 막아도 눌러 달라고 하지 않고, 글로 묻고 바로 듣는다
  const m = await open(0);
  await talker(m);
  await m.addInitScript(() => { speechSynthesis.speak = (u) => setTimeout(() => u.onerror?.(), 5); });
  await m.addInitScript(() => Object.defineProperty(Navigator.prototype, "userActivation", { get: () => ({ hasBeenActive: false }) }));
  await m.goto("/onboarding");
  await tell(m, "예");
  await m.getByRole("heading", { name: "평소에 불리는 별명이 있으세요?" }).waitFor();
  await m.getByText("지금 말씀하세요").waitFor();
  assert.deepEqual([await m.evaluate(() => window.read), await m.getByText("화면을 한 번 누르시면").count()], [[], 0]);
  // 가상 회원으로 보기를 누르면 이야기하지 않고 바로 들어간다
  await m.goto("/onboarding");
  await btn(m, "가상 회원으로 보기").click();
  await m.getByRole("link", { name: "놀이방" }).waitFor();
  assert.equal((await (await m.request.get("/api/session")).json()).me.id, 1);
  await m.close();
  // 말씀이 카테고리에 맞지 않아도 붙잡지 않는다. 한 번 더 여쭙고 넘어가며, 아무나 좋다는 대답도 받는다
  const w = await open(0);
  await talker(w);
  await w.goto("/onboarding");
  await btn(w, "가상 회원으로 보기").waitFor();
  const until = (text) => w.waitForFunction((t) => window.read.join(" ").includes(t), text);
  for (const said of ["예", "두루댁이라고 불러 주세요", "성당에 다녀요"]) await tell(w, said);
  await until("이웃에게 보일 수 있어 적지 않을게요");
  await tell(w, "거시기 있잖아");
  await until("좋아하시는 것은 천천히 알아갈게요");
  for (const said of ["해운대구요", "아무나 괜찮아요", "아니요"]) await tell(w, said);
  await until("말씀은 보관하지 않을게요");
  await w.getByRole("link", { name: "놀이방" }).waitFor();
  const { me: wide } = await (await w.request.get("/api/session")).json();
  assert.deepEqual([wide.interests, wide.relation, wide.store, ai.stored.members.some((r) => r.id === wide.id)], [["이것저것"], ["누구나"], false, false]); // 싫다고 하셔도 가입되고 바깥에 보내지 않는다
  await w.close();
  ok("버튼 없이 말로만 다섯 가지를 여쭙고 바로 들어가기, 분류와 시·군·구, 가입");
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
  await n.locator("#share").click(); await n.locator("#card").click(); await btn(n, "내 근처, 나와 비슷한 이웃을 서로 소개 받을래요.").click();
  await shot(n, "verify-meet");
  await btn(n, "동의하고 계속하기").click();
  await btn(n, "견본 신분증으로 해 보기").click();
  await n.getByText("뒷자리를 까맣게 가렸어요").waitFor({ timeout: 30_000 });
  await btn(n, "뒷자리가 안 보여요, 보내기").click();
  await n.getByText("본인 확인을 마쳤어요").waitFor();
  ok("이웃과 이야기할 때만 동의와 신분증 확인, 뒷자리 지우기, 운영자 확인");
}
