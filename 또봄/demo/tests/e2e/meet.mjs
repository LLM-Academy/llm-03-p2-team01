// [새이웃만나기]
import assert from "node:assert/strict";
import { open, btn, shot, shots, ok } from "./kit.mjs";

// 위치는 처음 시작할 때 한 번만 여쭙고, 다음부터는 묻지 않고 새로 고친다. 정확한 좌표는 서버로 가지 않는다
async function near() {
  const geo = { geolocation: { latitude: 35.157812, longitude: 129.059034 }, permissions: ["microphone", "geolocation"] };
  const [p, no] = await Promise.all([open(0, { first: true, ...geo }), open(0, { first: true })]);
  const sent = [];
  p.on("request", (r) => { if (r.url().endsWith("/api/me/spot")) sent.push(r.postDataJSON()); });
  const join = (g, nick) => g.request.post("/api/members", { data: { nick, over65: true, recommend: true, interests: ["요리", "산책"], gu: "부산진구", showGu: true } });
  for (const [g, nick] of [[p, "서면댁"], [no, "전포댁"]]) assert.equal((await join(g, nick)).status(), 200);
  for (const [url, data] of [["agree", { share: true, card: true, meet: true }], ["id-sample", {}]]) assert.equal((await p.request.post(`/api/me/${url}`, { data })).status(), 200);
  const ask = (g) => g.getByRole("heading", { name: "가까운 이웃을 찾아 드릴까요?" });
  await p.goto("/");
  await ask(p).waitFor();
  assert.equal(sent.length, 0); // 대답하시기 전에는 보내지 않는다
  await shot(p, "place-ask");
  const saved = p.waitForResponse("**/api/me/spot");
  await btn(p, "위치 허용하기").click();
  await saved;
  assert.deepEqual(sent, [{ lat: 35.16, lng: 129.06 }]);
  // 다시 열면 묻지 않고 새로 고친다
  await p.context().setGeolocation({ latitude: 35.17, longitude: 129.06 });
  const again = p.waitForResponse("**/api/me/spot");
  await p.reload();
  await again;
  await p.getByRole("link", { name: /새 이웃 만나기/ }).waitFor();
  assert.equal(await ask(p).count(), 0);
  assert.equal(sent.length, 2);
  // 3km 안의 이웃만 나오고, 거리는 구간으로만 보인다
  const picks = async () => (await (await p.request.get("/api/meet")).json()).picks;
  assert.ok((await picks()).length && (await picks()).every((x) => x.km === 3));
  await p.getByRole("link", { name: /새 이웃 만나기/ }).click();
  await p.getByText(/부산진구 · 3km 안/).first().waitFor();
  await shot(p, "meet-near");
  // 가까이에 이웃이 없으면 넓혀 찾는다
  await p.request.post("/api/me/spot", { data: { lat: 37.57, lng: 126.98 } });
  await p.context().setGeolocation({ latitude: 37.57, longitude: 126.98 });
  const moved = p.waitForResponse("**/api/me/spot");
  await p.goto("/meet");
  await moved;
  await p.getByText("3km 안에는 소개할 이웃이 없어요").waitFor();
  await shot(p, "meet-none");
  await btn(p, "5km까지 넓혀 찾기").click();
  await btn(p, "10km까지 넓혀 찾기").click();
  await btn(p, "거리 상관없이 찾기").click();
  await p.getByRole("article").waitFor();
  // 설정에는 위치 메뉴가 없다
  await p.goto("/settings");
  await btn(p, "내 정보 고치기").waitFor();
  assert.equal(await p.getByText("가까운 이웃 찾기").count(), 0);
  await shot(p, "settings-no-place");
  // 내 정보 고치기에서 이웃 소개를 끄면 위치도 지우고, 켜면 다시 받는다
  const near = async () => (await (await p.request.get("/api/session")).json()).me.near;
  const turn = async (on) => {
    await btn(p, "내 정보 고치기").click();
    const box = p.getByLabel("내 근처, 나와 비슷한 이웃을 서로 소개 받을래요.");
    assert.equal(await box.isChecked(), !on);
    await box.click();
    await box.scrollIntoViewIfNeeded();
    if (shots) await p.screenshot({ path: `${shots}/profile-near-${on ? "on" : "off"}.png` });
    await btn(p, "저장하기").click();
    await p.getByRole("dialog").waitFor({ state: "detached" });
  };
  await turn(false);
  await p.getByText("받지 않아요").waitFor();
  assert.equal(await near(), null);
  await turn(true);
  await p.getByText("받고 있어요").waitFor();
  assert.equal(await near(), 3);
  // 휴대폰에서 위치 허용을 끄면 다음에 열 때 저장된 위치를 지우고, 다시 묻지 않는다
  await p.context().clearPermissions();
  await p.context().grantPermissions(["microphone"]);
  const off = p.waitForResponse("**/api/me/spot");
  await p.goto("/");
  await off;
  assert.deepEqual(sent.at(-1), { on: false });
  await p.getByRole("link", { name: /새 이웃 만나기/ }).waitFor();
  assert.equal(await near(), null);
  assert.equal(await ask(p).count(), 0);
  // 위치를 받지 못해도 이웃 소개는 켜지고, 까닭을 알린다
  await p.goto("/settings");
  await turn(false);
  await p.getByText("받지 않아요").waitFor();
  await turn(true);
  await p.getByText("위치를 확인하지 못해").waitFor();
  assert.equal(await near(), null);
  // 허용하지 않아도 그대로 쓰고, 다시 묻지 않는다
  await no.goto("/");
  await ask(no).waitFor();
  await btn(no, "허용하지 않을래요").click();
  await no.getByRole("link", { name: /새 이웃 만나기/ }).waitFor();
  await no.reload();
  await no.getByRole("link", { name: /새 이웃 만나기/ }).waitFor();
  assert.equal(await ask(no).count(), 0);
  for (const g of [p, no]) await g.request.delete("/api/me"); // 다른 검사의 소개 후보에 섞이지 않게 한다
  ok("처음 한 번만 위치를 묻고 가까운 이웃 소개");
}

// 사진을 올린 두 회원이 서로를 넘겨 보며 친구 요청을 보낸다
export async function meet() {
  const who = (nick) => ({ nick, over65: true, recommend: true, interests: ["화초", "사진"], gu: "기장군", showGu: true });
  const [m, w, boss] = await Promise.all([open(0), open(0), open(9)]);
  for (const [p, nick] of [[m, "기장댁"], [w, "대변항"]]) {
    assert.equal((await p.request.post("/api/members", { data: who(nick) })).status(), 200);
    for (const [url, data] of [["agree", { share: true, card: true, meet: true }], ["id-sample", {}]]) assert.equal((await p.request.post(`/api/me/${url}`, { data })).status(), 200);
  }
  await m.goto("/settings");
  await m.getByText("내 정보 고치기").click();
  const png = await m.evaluate(() => { const c = document.createElement("canvas"); c.width = 1600; c.height = 1200; const g = c.getContext("2d"); g.fillStyle = "#6dae69"; g.fillRect(0, 0, 1600, 1200); g.fillStyle = "#fb8a5c"; g.arc(800, 600, 300, 0, 7); g.fill(); return c.toDataURL("image/png").split(",")[1]; });
  await m.locator("#photo").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
  // 밀거나 마우스 휠을 굴려 보일 곳을 맞춘다. 끝까지 밀어도 빈 곳은 보이지 않는다
  const frame = m.locator("[data-crop]");
  // 테두리 안쪽과 사진을 한 번에 잰다. 따로 재면 그사이 화면이 움직일 수 있다
  const middle = async () => {
    const [f, i] = await frame.evaluate((e) => { const r = e.getBoundingClientRect(), p = e.querySelector("img").getBoundingClientRect(); return [{ x: r.x + e.clientLeft, y: r.y + e.clientTop, w: e.clientWidth, h: e.clientHeight }, { x: p.x, y: p.y, w: p.width, h: p.height }]; });
    assert.ok(i.x <= f.x + 1 && i.y <= f.y + 1 && i.x + i.w >= f.x + f.w - 1 && i.y + i.h >= f.y + f.h - 1, "사진 밖이 보임");
    return (i.x + i.w / 2 - f.x) / f.w;
  };
  assert.ok(Math.abs(await middle() - 0.5) < 0.01);
  await frame.scrollIntoViewIfNeeded();
  const f = await frame.boundingBox();
  await m.mouse.move(f.x + 60, f.y + 150);
  await m.mouse.down();
  await m.mouse.move(f.x + 260, f.y + 150, { steps: 5 });
  await m.mouse.up();
  assert.ok(await middle() > 0.6);
  const photoWide = async () => (await m.getByAltText("고른 사진").boundingBox()).width;
  const [normal, top] = [await photoWide(), (await frame.boundingBox()).y];
  const until = async (done) => { for (let i = 0; !(await done()); i++) { assert.ok(i < 50, "사진 크기가 바뀌지 않음"); await m.waitForTimeout(50); } };
  await m.mouse.wheel(0, -300);
  await until(async () => await photoWide() > normal * 1.5);
  await middle();
  assert.equal((await frame.boundingBox()).y, top); // 크기를 바꾸는 동안 창은 내려가지 않는다
  await shot(m, "photo-crop");
  await m.mouse.wheel(0, 900);
  await until(async () => Math.abs(await photoWide() - normal) < 1); // 네모보다 작아지지 않는다
  await m.mouse.down();
  await m.mouse.move(f.x + 290, f.y + 150);
  await m.mouse.move(f.x + 560, f.y + 150, { steps: 3 });
  await m.mouse.up();
  assert.ok(Math.abs(await middle() - 2 / 3) < 0.01);
  await btn(m, "이 사진 올리기").click();
  await m.getByAltText("지금 올라가 있는 내 사진").waitFor();
  await btn(m, "닫기", true).click();
  await m.getByRole("dialog").waitFor({ state: "detached" });
  const { me } = await (await m.request.get("/api/session")).json();
  const seen = await w.request.get(`/api/media/${me.photo}`);
  assert.deepEqual([seen.status(), seen.headers()["content-type"], (await seen.body()).includes("Exif")], [200, "image/jpeg", false]);
  // 올라간 사진은 맞춰 둔 대로 잘려 있다. 주황 동그라미가 오른쪽으로 옮겨 가 왼쪽은 초록이다
  const [side, left, right] = await m.evaluate(async (src) => { const i = new Image(); i.src = src; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const g = c.getContext("2d"); g.drawImage(i, 0, 0); const red = (x) => g.getImageData(Math.round(x * i.width), Math.round(i.height / 2), 1, 1).data[0]; return [[i.width, i.height], red(0.35), red(0.85)]; }, `/api/media/${me.photo}`);
  assert.deepEqual([side, left < 150, right > 220], [[1000, 1000], true, true]);
  assert.equal((await boss.request.get(`/api/media/${me.photo}`)).status(), 403);
  assert.equal((await m.request.post("/api/photo", { data: Buffer.from(png, "base64") })).status(), 422);
  await w.goto("/");
  await w.getByRole("link", { name: /새 이웃 만나기/ }).click();
  const name = w.getByRole("article").getByRole("heading");
  await w.getByAltText("기장댁 님이 올린 사진").waitFor();
  await shot(w, "meet-photo");
  // 차단한 이웃은 친구 탭 맨 아래 가운데에서 보고 푼다
  assert.equal((await m.request.post("/api/blocks", { data: { userId: 5 } })).status(), 200);
  await m.goto("/friends");
  await btn(m, "차단한 이웃").waitFor();
  const [list, off] = [await m.getByRole("region", { name: "친구 목록" }).boundingBox(), await btn(m, "차단한 이웃").boundingBox()];
  assert.ok(off.y >= list.y + list.height && Math.abs(off.x + off.width / 2 - 195) < 2, "차단한 이웃 자리");
  await shot(m, "friends-top");
  await btn(m, "차단한 이웃").click();
  await shot(m, "friends-blocked");
  await btn(m, "차단 풀기").click();
  await m.getByText("차단한 이웃이 없어요.").waitFor();
  // 사진을 옆으로 밀어도 넘어가지 않는다. 화살표로만 넘긴다
  const at = await w.getByRole("article").boundingBox();
  await w.mouse.move(at.x + 250, at.y + 120);
  await w.mouse.down();
  await w.mouse.move(at.x + 60, at.y + 125, { steps: 6 });
  await w.mouse.up();
  await w.waitForTimeout(300);
  assert.equal(await name.textContent(), "기장댁 님");
  assert.equal(await w.getByText("옆으로 밀어도").count(), 0);
  await btn(w, "다음 이웃").click();
  await w.getByRole("article", { name: /3명 중 2번째/ }).waitFor();
  await w.getByText("시연용", { exact: true }).waitFor();
  for (const n of [2, 4, 5]) assert.equal((await w.request.get(`/neighbor/${n}.webp`)).status(), 200, `이웃 사진 ${n}`);
  for (const n of ["grandma", "grandpa"]) assert.equal((await w.request.get(`/character/${n}.webp`)).status(), 200, n);
  const under = async () => { const b = await btn(w, "친구 요청").boundingBox(); return b.y + b.height - (await w.getByRole("navigation", { name: "주요 메뉴" }).boundingBox()).y; };
  // 화살표는 사진 양옆 한가운데에 얹고, 친구 요청은 카드 안에서 한 줄을 채운다. 숨기기와 신고·차단은 두지 않는다
  const arrows = async (width) => {
    const [l, r, face, box, ask, nick] = await Promise.all([btn(w, "이전 이웃"), btn(w, "다음 이웃"), w.locator("[data-photo]"), w.getByRole("article"), btn(w, "친구 요청"), w.getByRole("list", { name: "관심사" })].map((x) => x.boundingBox()));
    assert.ok(Math.abs(face.width - face.height) < 1, `폭 ${width}에서 사진이 정사각형이다`);
    assert.ok(l.y + l.height <= nick.y, `폭 ${width}에서 화살표가 관심사를 가리지 않는다`);
    assert.ok(l.x >= face.x && r.x + r.width <= face.x + face.width && l.width >= 56 && r.height >= 56, `폭 ${width}에서 화살표가 사진 안에 있다`);
    assert.ok(Math.abs(l.x + l.width / 2 + r.x + r.width / 2 - face.x * 2 - face.width) < 2 && Math.abs(l.y + l.height / 2 - face.y - face.height / 2) < 2 && l.y === r.y, `폭 ${width}에서 화살표가 양옆 한가운데에 있다`);
    assert.ok(box.width >= Math.min(width, 520) - 40, `폭 ${width}에서 카드가 크다 ${box.width}`);
    assert.ok(ask.width >= box.width - 50 && ask.x > box.x && ask.y > face.y + face.height && ask.y + ask.height < box.y + box.height, `폭 ${width}에서 친구 요청이 카드 안을 채운다`);
  };
  await arrows(390);
  for (const n of ["숨기기", "신고"]) assert.equal(await w.getByRole("button", { name: n }).count(), 0, `${n} 버튼이 없다`);
  // 제목과 순서는 화면에 보이지 않고, 읽어 주는 기능에만 남긴다
  assert.equal(await w.getByText(/^\d \/ \d$/).count(), 0);
  assert.ok((await w.getByRole("heading", { name: "새 이웃 만나기" }).boundingBox()).width <= 1);
  // 설명에는 관심사만 적는다
  assert.equal(await w.getByText("같은 점").count(), 0);
  assert.deepEqual(await w.getByRole("list", { name: "관심사" }).getByRole("listitem").allTextContents(), ["시장 나들이", "사진", "산책"]);
  // 사진은 카드 폭을 채우는 정사각형이고, 관심사와 이름은 사진 위에 얹는다
  const [photo, card, title] = await Promise.all([w.locator("[data-photo]"), w.getByRole("article"), name].map((x) => x.boundingBox()));
  assert.ok(Math.abs(photo.width - card.width) < 1 && Math.abs(photo.width - photo.height) < 1, `사진 ${photo.width}x${photo.height}`);
  const likes = await w.getByRole("list", { name: "관심사" }).boundingBox();
  assert.ok(likes.y > photo.y && likes.y + likes.height <= title.y + 1, "관심사는 사진 안, 이름 위에 있다");
  assert.ok(title.y > photo.y && title.y + title.height <= photo.y + photo.height, "이름은 사진 안에 있다");
  assert.ok(await under() <= 0, "버튼이 하단 메뉴에 가리지 않아야 한다");
  // 낮은 화면에서도 사진은 정사각형이고 카드 전체가 내리지 않고 보인다
  for (const height of [844, 740, 700, 660]) {
    await w.setViewportSize({ width: 390, height });
    await w.waitForTimeout(100);
    const [face, whole, nav] = await Promise.all([w.locator("[data-photo]"), w.getByRole("article"), w.getByRole("navigation", { name: "주요 메뉴" })].map((x) => x.boundingBox()));
    assert.ok(Math.abs(face.height - face.width) < 1, `높이 ${height}에서 사진 ${face.height}`);
    assert.ok(whole.y >= 0 && whole.y + whole.height <= nav.y, `높이 ${height}에서 카드 전체가 바로 보인다`);
    if (height === 700) await shot(w, "meet-low");
  }
  // 좁은 휴대폰부터 컴퓨터까지 친구 요청 글자가 한 줄이고, 화살표가 사진 양옆 한가운데에 있다
  for (const width of [320, 344, 360, 375, 390, 412, 430, 768, 1280]) {
    await w.setViewportSize({ width, height: 844 });
    await w.waitForTimeout(100);
    const b = await btn(w, "친구 요청").evaluate((el) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      const [t, box] = [r.getBoundingClientRect(), el.getBoundingClientRect()];
      const size = parseFloat(getComputedStyle(el).fontSize);
      return { size, lines: Math.round(t.height / size), room: Math.min(t.left - box.left, box.right - t.right) };
    });
    assert.ok(b.size >= 19 && b.lines === 1 && b.room >= 2, `폭 ${width}에서 친구 요청 한 줄 ${JSON.stringify(b)}`);
    await arrows(width);
    if ([320, 360, 430, 1280].includes(width)) await shot(w, `meet-w${width}`);
  }
  await w.setViewportSize({ width: 390, height: 844 });
  // 글자를 두 배로 키워도 버튼이 카드 안에 있고, 버튼 글자가 세로로 쪼개지지 않는다
  await w.evaluate(() => { document.documentElement.style.fontSize = "250%"; });
  await w.waitForTimeout(100);
  const [big, wide] = await Promise.all([w.getByRole("article"), btn(w, "친구 요청")].map((x) => x.boundingBox()));
  assert.ok(wide.y + wide.height < big.y + big.height && wide.width > wide.height, "큰 글자에서 버튼 자리");
  const [back, label] = [await btn(w, "이전 이웃").boundingBox(), await w.getByRole("list", { name: "관심사" }).boundingBox()];
  assert.ok(back.y + back.height <= label.y, "큰 글자에서 화살표가 관심사를 가리지 않는다");
  await shot(w, "meet-big");
  await w.evaluate(() => { document.documentElement.style.fontSize = ""; });
  await w.setViewportSize({ width: 390, height: 844 });
  await w.waitForTimeout(100);
  await shot(w, "meet");
  await btn(w, "이전 이웃").click();
  await w.getByRole("article", { name: /3명 중 1번째/ }).waitFor();
  assert.equal(await btn(w, "이전 이웃").count(), 0, "첫 이웃에는 이전 화살표가 없다");
  await btn(w, "친구 요청").click();
  // 인사말을 묻지 않고 바로 보낸다. 다음 이웃이 같은 자리에 와도 잇따라 눌러 또 보내지 않는다
  await w.getByText("기장댁 님께 친구 요청을 보냈어요").waitFor();
  assert.ok(await btn(w, "친구 요청").isDisabled(), "보낸 직후에는 버튼을 쉰다");
  assert.equal(await w.getByRole("textbox").count(), 0);
  await shot(w, "meet-sent");
  await w.getByRole("article", { name: /2명 중 1번째/ }).waitFor();
  await btn(w, "다음 이웃").click();
  await w.getByRole("article", { name: /2명 중 2번째/ }).waitFor();
  await btn(w, "다음 이웃").click();
  await w.getByText("모두 보셨어요").waitFor();
  await btn(w, "처음부터 다시 보기").click();
  await w.getByRole("article", { name: /2명 중 1번째/ }).waitFor();
  const [got] = (await (await m.request.get("/api/friends")).json()).requests;
  assert.deepEqual([got.user.nick, got.greeting], ["대변항", ""]);
  ok("사진 올리기, 화살표로 이웃 넘기기, 인사말 없이 바로 친구 요청");
  await near();
}
