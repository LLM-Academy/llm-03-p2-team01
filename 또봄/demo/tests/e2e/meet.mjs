// [새이웃만나기]
import assert from "node:assert/strict";
import { open, btn, shot, ok } from "./kit.mjs";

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
  await btn(m, "이 사진 올리기").click();
  await m.getByAltText("지금 올라가 있는 내 사진").waitFor();
  await btn(m, "닫기", true).click();
  await m.getByRole("dialog").waitFor({ state: "detached" });
  const { me } = await (await m.request.get("/api/session")).json();
  const seen = await w.request.get(`/api/media/${me.photo}`);
  assert.deepEqual([seen.status(), seen.headers()["content-type"], (await seen.body()).includes("Exif")], [200, "image/jpeg", false]);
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
  // 사진을 옆으로 밀어도 넘어가지 않는다. 버튼으로만 넘긴다
  const at = await w.getByRole("article").boundingBox();
  await w.mouse.move(at.x + 250, at.y + 120);
  await w.mouse.down();
  await w.mouse.move(at.x + 60, at.y + 125, { steps: 6 });
  await w.mouse.up();
  await w.waitForTimeout(300);
  assert.equal(await name.textContent(), "기장댁 님");
  assert.equal(await w.getByText("옆으로 밀어도").count(), 0);
  await btn(w, "다음 이웃").click();
  await w.getByText("2 / 3").waitFor();
  await w.getByText("시연용", { exact: true }).waitFor();
  for (const n of ["grandma", "grandpa"]) assert.equal((await w.request.get(`/character/${n}.webp`)).status(), 200, n);
  const under = async () => { const b = await btn(w, "친구 요청").boundingBox(); return b.y + b.height - (await w.getByRole("navigation", { name: "주요 메뉴" }).boundingBox()).y; };
  const [l, c, r] = await Promise.all(["이전 이웃", "친구 요청", "다음 이웃"].map((n) => btn(w, n).boundingBox()));
  assert.ok(l.x < c.x && c.x < r.x && l.y === c.y && c.y === r.y, "이전 이웃, 친구 요청, 다음 이웃 순서");
  // 사진은 카드 폭을 채우되 320px보다 높아지지 않고, 이름은 사진 위에 얹는다
  const [photo, card, title] = await Promise.all([w.locator("[data-photo]"), w.getByRole("article"), name].map((x) => x.boundingBox()));
  assert.ok(Math.abs(photo.width - card.width) < 1 && photo.height <= 320 && photo.height > 250, `사진 ${photo.width}x${photo.height}`);
  assert.ok(title.y > photo.y && title.y + title.height <= photo.y + photo.height, "이름은 사진 안에 있다");
  assert.ok(await under() <= 0, "버튼이 하단 메뉴에 가리지 않아야 한다");
  // 화면이 낮으면 사진 높이를 줄인다. 700px까지는 숨기기도 내리지 않고 보이고, 더 낮아도 같은 점과 버튼은 바로 보인다
  for (const height of [844, 740, 700, 660]) {
    await w.setViewportSize({ width: 390, height });
    await w.waitForTimeout(100);
    const [face, hide, same, next, nav] = await Promise.all([w.locator("[data-photo]"), btn(w, "숨기기"), w.getByText("나와 같은 점"), btn(w, "다음 이웃"), w.getByRole("navigation", { name: "주요 메뉴" })].map((x) => x.boundingBox()));
    assert.ok(nav.y - next.y - next.height < 20, `높이 ${height}에서 버튼이 하단 메뉴 바로 위에 붙는다`);
    assert.ok(face.height >= face.width * 0.73, `높이 ${height}에서 사진 ${face.height}`);
    if (height >= 700) assert.ok(hide.y + hide.height <= next.y, `높이 ${height}에서 숨기기가 바로 보인다`);
    assert.ok(same.y + same.height <= next.y - 12 && next.y + next.height <= nav.y, `높이 ${height}에서 같은 점과 버튼이 바로 보인다`);
    if (height === 700) await shot(w, "meet-low");
  }
  // 좁은 휴대폰부터 컴퓨터까지 세 버튼의 글자가 한 줄이고, 버튼 밖으로 나가지 않는다
  for (const width of [320, 344, 360, 375, 390, 412, 430, 768, 1280]) {
    await w.setViewportSize({ width, height: 844 });
    await w.waitForTimeout(100);
    for (const n of ["이전 이웃", "친구 요청", "다음 이웃"]) {
      const b = await btn(w, n).evaluate((el) => {
        const r = document.createRange();
        r.selectNodeContents(el);
        const [t, box] = [r.getBoundingClientRect(), el.getBoundingClientRect()];
        const size = parseFloat(getComputedStyle(el).fontSize);
        return { size, lines: Math.round(t.height / size), room: Math.min(t.left - box.left, box.right - t.right) };
      });
      assert.ok(b.size >= 19 && b.lines === 1 && b.room >= 2, `폭 ${width}에서 ${n} 한 줄 ${JSON.stringify(b)}`);
    }
    if ([320, 360, 430, 1280].includes(width)) await shot(w, `meet-w${width}`);
  }
  await w.setViewportSize({ width: 390, height: 844 });
  // 끝까지 내리면 숨기기가 버튼에 가리지 않는다
  await w.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  const [hide, bar] = await Promise.all([btn(w, "숨기기"), btn(w, "다음 이웃")].map((x) => x.boundingBox()));
  assert.ok(hide.y + hide.height <= bar.y, "숨기기가 버튼에 가림");
  await w.evaluate(() => scrollTo(0, 0));
  // 글자를 두 배로 키우면 버튼을 아래에 붙이지 않아 카드를 덮지 않고, 버튼 글자도 세로로 쪼개지지 않는다
  await w.evaluate(() => { document.documentElement.style.fontSize = "250%"; });
  await w.waitForTimeout(100);
  const [big, wide] = await Promise.all([w.getByRole("article"), btn(w, "친구 요청")].map((x) => x.boundingBox()));
  assert.ok(wide.y >= big.y + big.height && wide.width > wide.height, "큰 글자에서 버튼 자리");
  await shot(w, "meet-big");
  await w.evaluate(() => { document.documentElement.style.fontSize = ""; });
  await w.setViewportSize({ width: 390, height: 844 });
  await shot(w, "meet");
  await btn(w, "이전 이웃").click();
  await w.getByText("1 / 3").waitFor();
  await btn(w, "친구 요청").click();
  // 인사말을 묻지 않고 바로 보낸다. 다음 이웃이 같은 자리에 와도 잇따라 눌러 또 보내지 않는다
  await w.getByText("기장댁 님께 친구 요청을 보냈어요").waitFor();
  assert.ok(await btn(w, "친구 요청").isDisabled(), "보낸 직후에는 버튼을 쉰다");
  assert.equal(await w.getByRole("textbox").count(), 0);
  await shot(w, "meet-sent");
  await w.getByText("1 / 2").waitFor();
  await btn(w, "다음 이웃").click();
  await w.getByText("2 / 2").waitFor();
  await btn(w, "다음 이웃").click();
  await w.getByText("모두 보셨어요").waitFor();
  await btn(w, "처음부터 다시 보기").click();
  await w.getByText("1 / 2").waitFor();
  // 숨기면 그 자리에 다음 이웃이 온다
  const gone = await name.textContent();
  await btn(w, `${gone} 숨기기`).click();
  await w.getByText("1 / 1").waitFor();
  assert.notEqual(await name.textContent(), gone);
  const [got] = (await (await m.request.get("/api/friends")).json()).requests;
  assert.deepEqual([got.user.nick, got.greeting], ["대변항", ""]);
  ok("사진 올리기, 버튼으로 이웃 넘기기, 인사말 없이 바로 친구 요청");
}
