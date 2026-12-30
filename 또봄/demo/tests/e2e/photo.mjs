// [게임방] 사진 만들기: 빈 종이에서 시작해 한 화면에 펼쳐 둔 글, 배경, 그림, 테두리를 마음대로 넣는다. 붙인 것은 끌거나 버튼으로 옮기고, 되돌리고, 그림 파일로 저장한다. 사진과 글은 서버로 보내지 않는다
import assert from "node:assert/strict";
import { btn, ok, shot } from "./kit.mjs";

export async function photo(p) {
  const card = p.getByRole("img", { name: /^만드는 사진/ });
  const head = (name) => p.getByRole("heading", { name }).waitFor();
  const dot = (x, y) => card.evaluate((c, [x, y]) => [...c.getContext("2d").getImageData(x, y, 1, 1).data].slice(0, 3).join(), [x, y]);
  const look = () => card.evaluate((c) => c.toDataURL("image/jpeg", 0.5));
  // 누를 때마다 그림이 실제로 바뀐다
  const changes = async (act) => {
    const old = await look(), h = await card.elementHandle();
    await act();
    await p.waitForFunction(([c, old]) => c.toDataURL("image/jpeg", 0.5) !== old, [h, old]);
  };
  const fits = async () => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "사진 만들기 넘침");
  const posts = [];
  const watch = (r) => { if (r.method() !== "GET") posts.push(r.url()); };
  p.on("request", watch);
  const size = p.viewportSize();
  await p.setViewportSize({ width: 320, height: 700 });

  await btn(p, "사진 만들기").click();
  await head("사진 만들기");
  await p.getByRole("img", { name: "만드는 사진: 빈 종이" }).waitFor();
  await p.waitForFunction(() => { const c = document.querySelector("canvas[role=img]"); return c.getContext("2d").getImageData(540, 540, 1, 1).data[3] === 255; });
  assert.equal(await dot(540, 540), "255,255,255"); // 미리 만들어 둔 배경이 없다
  assert.equal(await btn(p, "저장", true).isDisabled(), true);
  // 글, 배경, 그림, 테두리가 칸을 열지 않아도 모두 보인다
  const group = (name) => p.getByRole("group", { name, exact: true });
  for (const n of ["글", "색", "그림", "테두리", "붓", "고른 것 고치기"]) await group(n).waitFor();
  // 배경: 색이나 내 사진
  const color = (name) => group("색").getByRole("button", { name }).click();
  assert.equal(await btn(p, "채우기").isDisabled(), true);
  await color("노랑");
  assert.equal(await dot(20, 20), "255,255,255"); // 색만 고르면 아직 칠하지 않는다
  await changes(() => btn(p, "채우기").click());
  assert.equal(await dot(20, 20), "255,216,61");
  const png = await p.evaluate(() => { const c = document.createElement("canvas"); c.width = 1200; c.height = 800; const g = c.getContext("2d"); g.fillStyle = "#3a7"; g.fillRect(0, 0, 1200, 800); return c.toDataURL("image/png").split(",")[1]; });
  await changes(() => p.locator("#card-photo").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") }));
  // 색칠: 색을 고르고 문지르면 지나간 자리만 칠해지고, 한 번 문지른 것은 한 번에 되돌아간다
  const at = async (x, y) => { await card.scrollIntoViewIfNeeded(); const r = await card.boundingBox(); return [r.x + (x * r.width) / 1080, r.y + (y * r.height) / 1080]; };
  const rub = async (...spots) => { await p.evaluate(() => scrollTo(0, 0)); await p.mouse.move(...await at(...spots[0])); await p.mouse.down(); for (const s of spots.slice(1)) await p.mouse.move(...await at(...s), { steps: 5 }); await p.mouse.up(); };
  const until = (x, y, want) => p.waitForFunction(([x, y, want]) => [...document.querySelector("canvas[role=img]").getContext("2d").getImageData(x, y, 1, 1).data].slice(0, 3).join() === want, [x, y, want]);
  const under = await dot(300, 200);
  await color("파랑");
  await rub([100, 200], [500, 200]);
  await until(300, 200, "36,86,199");
  assert.equal(await dot(300, 300), under);
  await btn(p, "되돌리기").click();
  await until(300, 200, under);
  // 붓 굵기: 굵게 칠하면 더 넓게 칠해진다. 지우개는 칠한 색만 지워 그 아래 배경이 다시 보인다
  assert.equal(await btn(p, "지우개").isDisabled(), true);
  await btn(p, "굵게").click();
  await rub([100, 200], [500, 200]);
  await until(300, 222, "36,86,199");
  await btn(p, "지우개").click();
  await btn(p, "가늘게").click();
  await rub([300, 100], [300, 320]);
  await until(300, 200, under);
  await until(340, 200, "36,86,199"); // 가는 지우개는 지나간 자리만 지운다
  for (let i = 0; i < 2; i++) await btn(p, "되돌리기").click();
  await until(300, 222, under);
  await btn(p, "보통").click();
  // 확대: 버튼을 밀어내지 않고 화면을 꽉 채운다. 그대로 칠할 수 있고, 축소나 휴대폰 뒤로 가기로 돌아온다
  const wide = async () => (await card.boundingBox()).width;
  await color("파랑");
  const normal = await wide();
  await btn(p, "확대").click();
  await p.getByRole("dialog", { name: "사진 크게 보기" }).waitFor();
  assert.ok(await wide() > normal && await wide() > 300);
  assert.equal(await p.evaluate(() => !!document.elementFromPoint(innerWidth / 2, innerHeight - 5).closest("nav")), false); // 하단 메뉴를 덮는다
  await fits();
  await rub([100, 200], [500, 200]);
  await until(300, 200, "36,86,199");
  await btn(p, "축소").click();
  await btn(p, "확대").waitFor();
  assert.equal(await wide(), normal);
  await until(300, 200, "36,86,199"); // 확대해서 칠한 것이 그대로 남는다
  await btn(p, "확대").click();
  await btn(p, "축소").waitFor();
  await p.evaluate(() => history.back());
  await btn(p, "확대").waitFor();
  await head("사진 만들기");
  await btn(p, "되돌리기").click();
  await until(300, 200, under);
  // 글: 쓰면 바로 생기고, 다 지우면 없어진다
  const write = p.getByLabel("쓸 글");
  assert.equal(await btn(p, "크게").isDisabled(), true);
  await write.fill("안녕");
  await write.fill("");
  await p.getByRole("img", { name: "만드는 사진: 빈 종이" }).waitFor();
  await changes(() => write.pressSequentially("건강하세요"));
  await p.getByRole("img", { name: "만드는 사진: 건강하세요", exact: true }).waitFor(); // 글자마다 따로 생기지 않는다
  await changes(() => group("글자 색").getByRole("button", { name: "하양" }).click());
  for (const n of ["크게", "작게", "돌리기"]) await changes(() => btn(p, n, true).click());
  await fits();
  assert.equal(await p.getByRole("button", { name: /^(왼쪽|오른쪽|위로|아래로)$/ }).count(), 0);
  await rub([540, 540], [540, 200]); // 끌어서 옮긴다
  await btn(p, "새 글").click();
  assert.equal(await write.inputValue(), "");
  // 그림: 원하는 만큼 붙이고, 눌러서 고르고, 끌어 옮긴다
  await changes(() => btn(p, "장미", true).click());
  // 고른 것의 손잡이: 옆은 옆으로만, 아래는 아래로만, 모서리는 대각선으로 늘어난다. 줄일 수도 있다
  const differs = (x, y, old) => p.waitForFunction(([x, y, old]) => [...document.querySelector("canvas[role=img]").getContext("2d").getImageData(x, y, 1, 1).data].slice(0, 3).join() !== old, [x, y, old]);
  const pick = async (x, y) => { await p.evaluate(() => scrollTo(0, 0)); await p.mouse.click(...await at(x, y)); };
  await pick(60, 1000);
  const [side, below, corner, edge] = [await dot(860, 600), await dot(600, 860), await dot(800, 800), await dot(600, 480)];
  for (const [from, to, change, same] of [
    [[795, 600], [945, 600], [860, 600, side], [600, 860, below]],
    [[600, 795], [600, 945], [600, 860, below], [860, 600, side]],
    [[795, 795], [945, 945], [800, 800, corner]],
    [[600, 405], [600, 600], [600, 480, edge], [860, 600, side]],
  ]) {
    await pick(600, 600);
    await rub(from, to);
    await pick(60, 1000);
    await differs(...change);
    if (same) assert.equal(await dot(same[0], same[1]), same[2]);
    await btn(p, "되돌리기").click(); // 한 번 끈 것은 한 번에 되돌아간다
    await until(...change);
  }
  await changes(() => btn(p, "나비", true).click());
  await p.getByRole("img", { name: "만드는 사진: 건강하세요, 장미, 나비" }).waitFor();
  await p.evaluate(() => scrollTo(0, 0));
  await p.mouse.click(...await at(60, 1000)); // 빈 곳을 누르면 고른 것이 풀린다
  assert.equal(await btn(p, "크게").isDisabled(), true);
  const plain = await dot(200, 900);
  await p.mouse.move(...await at(660, 660));
  await p.mouse.down();
  await p.mouse.move(...await at(400, 800), { steps: 4 });
  await p.mouse.move(...await at(200, 900), { steps: 4 });
  await p.mouse.up();
  await p.waitForFunction((old) => { const c = document.querySelector("canvas[role=img]"); return [...c.getContext("2d").getImageData(200, 900, 1, 1).data].slice(0, 3).join() !== old; }, plain);
  await btn(p, "되돌리기").click(); // 한 번 끈 것은 한 번에 되돌아간다
  await p.waitForFunction((old) => { const c = document.querySelector("canvas[role=img]"); return [...c.getContext("2d").getImageData(200, 900, 1, 1).data].slice(0, 3).join() === old; }, plain);
  // 칠하는 중에도 붙인 것을 톡 누르면 그것을 고른다
  await color("초록");
  await p.evaluate(() => scrollTo(0, 0));
  await p.mouse.click(...await at(660, 660));
  await btn(p, "지우기").click();
  await p.getByRole("img", { name: "만드는 사진: 건강하세요, 장미", exact: true }).waitFor();
  await changes(() => group("테두리").getByRole("button", { name: "금색" }).click());
  await fits();
  await shot(p, "photo-card");
  const [file] = await Promise.all([p.waitForEvent("download"), btn(p, "저장", true).click()]);
  assert.equal(file.suggestedFilename(), "또봄-사진.jpg");
  await p.getByText("저장했어요").waitFor();
  assert.deepEqual(posts, []);
  p.off("request", watch);
  // 저장하지 않은 것이 있으면 나가기 전에 묻는다
  await btn(p, "되돌리기").click();
  await p.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link", { name: "홈" }).click();
  await btn(p, "그만 쓸게요").click();
  await p.waitForURL((x) => x.pathname === "/");
  await p.setViewportSize(size);
  ok("사진 만들기: 빈 종이에서 배경, 글, 그림, 테두리, 끌어 옮기기, 되돌리기, 저장");
}
