// 실제 사용자를 받는 서버(TTOBOM_REAL=1)의 화면 검사. 초대, 동의, 가입, 글과 사진, 친구, 편지, 링크 막기까지 두 사람으로 해 본다.
// 실행: npm run e2e:real   같은 폴더에서 npm run dev나 npm run e2e가 켜져 있으면 먼저 끈다.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { ai, base, btn, ok, open, problems, report, shot, start, stop } from "./e2e/kit.mjs";

try {
  await start({ TTOBOM_REAL: "1", REQUIRE_ID: "", OPEN_DEMO: "1" }); // 시연용 설정이 남아 있어도 실제 사용자 쪽을 따른다
  const { site, supabase } = base();
  const linkIn = (s) => s.match(/https?:\/\/\S+\/in#[\w-]{32}/)[0];
  const { stdout } = await promisify(execFile)(process.execPath, ["scripts/invite.mjs", "검사 운영자", site], { env: { ...process.env, SUPABASE_URL: supabase, SUPABASE_SECRET_KEY: "test", TTOBOM_REAL: "1" } });
  const me = async (p) => (await (await p.request.get("/api/session")).json()).me;

  // 링크가 없으면 아무것도 볼 수 없다. 예전 시연용 쿠키로도 들어가지 못한다
  const out = await open(1);
  await out.goto("/");
  await out.getByRole("heading", { name: "초대받은 분만 들어오실 수 있어요" }).waitFor();
  await shot(out, "real-closed");
  assert.equal(await me(out), null);
  for (const url of ["memory", "room", "people/1", "friends", "admin", "media/1"]) assert.equal((await out.request.get(`/api/${url}`)).status(), 401, url);
  for (const [url, data] of [["members", { nick: "몰래", over65: true, interests: ["산책"] }], ["demo/enter", { id: 1 }], ["ai/buddy", { agree: true, lines: [{ me: true, text: "안녕" }] }]]) assert.equal((await out.request.post(`/api/${url}`, { data })).status(), 401, url);
  await out.goto(`/in#${"x".repeat(32)}`);
  await out.getByText("쓸 수 없는 링크예요").waitFor();
  ok("링크 없이는 들어오지 못함");

  // 운영자가 링크를 만든다
  const boss = await open(0);
  await boss.goto(linkIn(stdout));
  await boss.waitForURL(/\/admin$/);
  const invite = async (label) => {
    await boss.locator("#invite-label").fill(label);
    await btn(boss, "링크 만들기").click();
    await boss.getByText(`${label} 링크예요`).waitFor();
    return boss.locator("#invite-url").textContent();
  };
  await boss.getByText("회원 0명이 쓰고 있어요").waitFor();
  const [one, two] = [await invite("어르신 하나"), await invite("어르신 둘")];
  await shot(boss, "real-admin");
  ok("운영자 링크로 들어가 회원 링크 만들기");

  // 동의하고, 말을 글로 바꾸지 못하는 기기에서 글로 적어 가입한다
  const a = await open(0, { permissions: [] });
  await a.addInitScript(() => { delete window.SpeechRecognition; delete window.webkitSpeechRecognition; });
  await a.goto(one);
  await a.getByRole("heading", { name: "또봄에 오신 것을 환영해요" }).waitFor();
  await shot(a, "real-consent");
  assert.equal((await a.request.post("/api/members", { data: { nick: "몰래", over65: true, interests: ["산책"] } })).status(), 403); // 동의 전에는 가입할 수 없다
  await btn(a, "동의하고 들어가기").click();
  await a.waitForURL(/\/onboarding/);
  assert.equal(await a.getByText("가상 회원으로 보기").count(), 0);
  await btn(a, "글로 적을게요").click({ timeout: 40_000 });
  await a.locator("#nick").fill("동백");
  await btn(a, "산책").click();
  await btn(a, "다 적었어요").click();
  await a.getByText("만 65세 이상 어르신을 위한 곳").waitFor();
  await a.locator("#over65").check();
  await shot(a, "real-join-form");
  await btn(a, "다 적었어요").click();
  await a.getByRole("link", { name: /새 이웃 만나기/ }).waitFor();
  const pass = (await a.context().cookies()).find((c) => c.name === "ttobom_pass");
  assert.ok(pass.httpOnly && pass.expires * 1000 - Date.now() > 170 * 86_400_000, "브라우저를 닫아도 로그인이 유지된다");
  ok("동의하고 글로 적어 가입");

  const b = await open(0);
  await b.goto(two);
  await btn(b, "동의하고 들어가기").click();
  await b.waitForURL(/\/onboarding/);
  assert.equal((await b.request.post("/api/members", { data: { nick: "해운대", over65: true, interests: ["산책"] } })).status(), 200);
  const [idA, idB] = [(await me(a)).id, (await me(b)).id];
  // 다른 회원의 번호를 쿠키에 적어도 그 회원이 되지 않는다
  await b.context().addCookies([{ name: "ttobom_demo_user", value: String(idA), url: site }]);
  assert.equal((await me(b)).id, idB);

  // 신분증 없이 동의만 한다. 가상 이웃과 글은 없다
  await a.goto("/meet");
  await a.getByRole("link", { name: "살펴보고 동의하기" }).click();
  await a.getByRole("heading", { name: "이웃과 만나기 전에" }).waitFor();
  assert.equal(await a.getByText("신분증").count(), 0);
  await a.locator("#share").click(); await a.locator("#meet").click();
  await shot(a, "real-agree");
  await btn(a, "동의하고 계속하기").click();
  await a.getByRole("heading", { name: "동의해 주셔서 고마워요" }).waitFor();
  assert.equal((await b.request.post("/api/me/agree", { data: { share: true, meet: true } })).status(), 200);
  assert.deepEqual((await (await a.request.get("/api/memory")).json()).posts, []);
  assert.deepEqual((await (await a.request.get("/api/meet")).json()).picks.map((p) => p.id), [idB]);
  await a.goto("/settings");
  await a.getByRole("link", { name: "나의 인생 이야기" }).waitFor();
  assert.equal(await a.getByText("자녀 안부 알림").count(), 0);
  await shot(a, "real-settings");
  // 동의는 내 정보 고치기의 체크 박스로만 켜고 끈다
  assert.equal(await a.getByText(/이웃과 만나기 동의|말로 쓰기와 AI/).count(), 0);
  assert.equal((await a.getByRole("link", { name: "나의 인생 이야기" }).boundingBox()).height, 70);
  const agree = async (id, on, look) => {
    await btn(a, "내 정보 고치기").click();
    assert.equal(await a.locator(id).isChecked(), !on);
    await a.locator(id).setChecked(on);
    await look?.();
    await btn(a, "저장하기").click();
    await a.getByRole("dialog").waitFor({ state: "detached" });
    const m = await me(a);
    return [m.verified, m.recommend, m.speech, m.tidyLetter, m.talk];
  };
  assert.deepEqual(await agree("#voice", true, async () => {
    for (const t of ["AI 회사(미국 구글)", "마이크가 저절로 켜져요"]) await a.getByRole("dialog").getByText(t).waitFor(); // 켜기 전에 무엇에 동의하는지 모두 보여준다
    await a.locator("#share").scrollIntoViewIfNeeded();
    if (process.env.SHOTS) await a.screenshot({ path: `${process.env.SHOTS}/real-consent-boxes.png` });
  }), [true, true, true, true, true]);
  assert.deepEqual(await agree("#voice", false), [true, true, false, false, false]);
  assert.deepEqual(await agree("#share", false), [false, false, false, false, false]);
  assert.deepEqual(await agree("#share", true, () => a.locator("#recommend").setChecked(true)), [true, true, false, false, false]);
  ok("신분증 없이 동의하고, 가상 자료 없이 실제 이웃만 보임");

  // 사진과 글, 동시에 올리기
  const jpg = Buffer.from((await a.evaluate(() => { const c = document.createElement("canvas"); c.width = c.height = 300; c.getContext("2d").fillRect(0, 0, 300, 300); return c.toDataURL("image/jpeg").split(",")[1]; })), "base64");
  const photo = await (await a.request.post("/api/photo?for=story", { data: jpg })).json();
  const post = (p, n, more = {}) => p.request.post("/api/posts", { data: { room: "free", text: `이야기 ${n}`, key: `real-key-${n}`, ...more } });
  assert.equal((await post(a, 0, { photoId: photo.id })).status(), 200);
  assert.deepEqual(await Promise.all([1, 2, 3, 4].map(async (n) => (await post(n % 2 ? a : b, n)).status())), [200, 200, 200, 200]);
  await b.goto("/memory");
  for (const n of [0, 1, 2, 3, 4]) await b.getByText(`이야기 ${n}`, { exact: true }).waitFor();
  assert.deepEqual(await (await b.request.get(`/api/media/${photo.id}`)).body(), jpg);
  assert.equal(ai.files.size, 1);
  ok("사진과 글을 동시에 올려도 모두 남음");

  // 친구와 편지
  assert.equal((await a.request.post("/api/connections", { data: { userId: idB } })).status(), 200);
  await b.goto("/friends");
  await b.locator("[aria-controls=finder]").click();
  await btn(b, "친구 할래요").click();
  await b.getByText("동백 님과 친구가 됐어요.").waitFor();
  const box = (await (await a.request.get("/api/friends")).json()).friends[0].id;
  assert.equal((await a.request.post(`/api/mailbox/${box}/letters`, { data: { text: "반가워요", key: "real-letter-1" } })).status(), 200);
  await b.goto("/letters");
  await b.getByText("동백 님", { exact: true }).waitFor();
  await b.getByText("새 편지가 왔어요.").waitFor();
  assert.equal((await b.request.post("/api/ai/voice", { data: { text: "반가워요", personal: true } })).status(), 403); // 편지는 바깥으로 보내지 않고 기기 음성으로 읽는다
  assert.equal((await out.request.get(`/api/mailbox/${box}/letters`)).status(), 401);
  ok("친구가 되어 편지 주고받기");

  // 가상 걸음은 없고, Android 앱으로 열었을 때만 휴대전화가 센 걸음이 나온다
  await b.goto("/inbox");
  await b.getByRole("heading", { name: "내 소식" }).waitFor();
  assert.equal(await b.getByText("오늘 걸으신 걸음").count(), 0);
  const today = new Date(Date.now() + 9 * 3_600_000).toISOString().slice(0, 10);
  await b.goto(`/steps.html#${today}=3456&at=${Date.now()}&since=${today}&to=inbox`);
  await b.getByText("3,456걸음").waitFor();
  assert.equal(await b.getByText("시연용 가상 걸음 수예요.").count(), 0);
  ok("휴대전화가 센 걸음 보기");

  // 운영 화면에 가입과 접속이 보이고, 링크를 막으면 바로 나가며, 새 링크로 이어 쓴다
  await boss.reload();
  const row = boss.locator(".item").filter({ hasText: "어르신 둘" });
  await row.getByText(/해운대 님으로 가입 .*마지막 접속/).waitFor();
  await row.getByRole("button", { name: "링크 막기" }).click();
  await row.getByText("막은 링크예요.").waitFor();
  assert.equal(await me(b), null);
  await row.getByRole("button", { name: "새 링크로 바꾸기" }).click();
  await boss.getByText("어르신 둘 링크예요").waitFor();
  await b.goto("/scam");
  await b.goto(await boss.locator("#invite-url").textContent());
  await b.getByRole("link", { name: /새 이웃 만나기/ }).waitFor();
  assert.equal((await me(b)).id, idB);
  for (const [m, url, data] of [["get", "admin"], ["post", "admin/invites", { label: "몰래" }]]) assert.equal((await b.request[m](`/api/${url}`, { data })).status(), 403);
  ok("링크 막기와 새 링크, 회원은 운영 화면을 못 봄");

  // 떠나면 사진까지 지워진다
  assert.equal((await a.request.delete("/api/me")).status(), 200);
  assert.equal(ai.files.size, 0);
  assert.equal(await me(a), null);
  assert.deepEqual([ai.stored.members, ai.stored.book], [[], []]);
  ok("떠나면 정보와 사진이 지워짐");
  assert.deepEqual(problems, []);
} catch (e) {
  await report(e);
  process.exitCode = 1;
} finally {
  await stop();
}
