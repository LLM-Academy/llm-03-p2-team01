// [공통] 여러 화면에 걸친 규칙
import assert from "node:assert/strict";
import { open, btn, homeOnly, shot, ok, problems } from "./kit.mjs";
import { talker, tell } from "./join.mjs";

// '뒤로' 버튼은 봄이와 이야기하기에만 있다. 휴대폰 뒤로 가기는 열어 둔 단계만 닫고, 쓰던 것이 있을 때 하단 메뉴를 누르면 한 번 묻는다
export async function backward() {
  const k = await open(5);
  const back = k.locator("header").getByText("뒤로");
  const at = (u) => k.waitForURL((x) => x.pathname === u);
  await k.goto("/memory");
  await k.locator("main article").filter({ has: k.getByRole("button", { name: /^꽃 / }) }).last().getByRole("link", { name: /^댓글/ }).click();
  await k.waitForURL(/posts/); // 바로 쓰는 화면이 열린다
  const box = k.locator("main textarea");
  const asks = k.getByText("그만 쓰실까요?");
  // 댓글 화면에는 쓰는 동안에도 '뒤로'가 없고, 휴대폰 뒤로 가기로 목록에 돌아간다
  await btn(k, "직접 작성할게요").click();
  await box.fill("저도 그래요");
  assert.equal(await back.count(), 0);
  await k.evaluate(() => history.back());
  await at("/memory");
  await k.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link", { name: "홈" }).click(); // 이야기방 목록에는 '뒤로'가 없다
  await at("/");
  await k.getByRole("link", { name: "이야기방" }).click();
  await btn(k, "글쓰기").click();
  await k.locator("#snap").waitFor({ state: "attached" });
  await btn(k, "사진 없이 쓰기").click();
  await btn(k, "직접 작성할게요").click();
  await box.fill("장기를 좋아해요");
  await k.goBack();
  await k.getByText("3단계 중 1단계").waitFor();
  await k.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link", { name: "홈" }).click();
  await btn(k, "그만 쓸게요").click();
  await at("/");
  await k.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link", { name: "친구" }).click();
  // 휴대폰 뒤로 가기도 열린 칸만 닫고, 한 번 더 누르면 앞 화면으로 간다
  await btn(k, "친구 끊기").click();
  await btn(k, "아니요").waitFor();
  await k.evaluate(() => history.back());
  await btn(k, "아니요").waitFor({ state: "detached" });
  assert.equal(new URL(k.url()).pathname, "/friends");
  await k.evaluate(() => history.back());
  await at("/");
  await k.goto("/");
  await k.locator("header").getByRole("link", { name: /내 소식/ }).click();
  await at("/inbox");
  await k.getByRole("heading", { name: "내 소식" }).waitFor();
  await k.getByText(/님( 외 \d+분)?이 꽃 (한 송이|\d+송이)를 보냈어요\./).first().waitFor(); // 받은 꽃
  await shot(k, "inbox-flowers");
  assert.equal(await back.count(), 0); // 내 소식에는 '뒤로'가 없고 하단 메뉴로 나간다
  await k.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link", { name: "홈" }).click();
  await at("/");
  await k.goto("/care");
  await k.locator("#care-name").fill("큰딸");
  await k.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link", { name: "홈" }).click();
  await asks.waitFor();
  await shot(k, "leaving");
  await btn(k, "이어서 쓸게요").click();
  assert.equal(await k.locator("#care-name").inputValue(), "큰딸");
  // 주소로 바로 들어온 글은 하단 메뉴로 나간다
  await k.goto("/posts/12");
  await k.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link", { name: "홈" }).click();
  await at("/");
  // 홈에 오면 앞에 남은 기록이 없어 휴대폰 뒤로 가기로 앱이 꺼진다. 새로고침을 거쳐 온 기록도, 이어서 옮겨 다닌 기록도 비운다
  await homeOnly(k);
  await k.evaluate(() => { window.stayed = true; });
  for (const name of ["친구", "편지함", "설정", "홈"]) {
    await k.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link", { name }).click();
    await at({ 친구: "/friends", 편지함: "/letters", 설정: "/settings", 홈: "/" }[name]);
  }
  await homeOnly(k);
  assert.ok(await k.evaluate(() => window.stayed), "홈으로 갈 때 화면을 새로 불러왔다");
  // 홈이 아닌 화면으로 처음 들어왔어도 홈에서 꺼진다
  const n = await open(5);
  await n.goto("/friends");
  await n.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link", { name: "홈" }).click();
  await homeOnly(n);
  await n.goBack();
  assert.equal(n.url(), "about:blank"); // 또봄을 벗어났다
  ok("안쪽 화면의 뒤로");
}

// 가장 좁은 화면(320px)과 글자 200%(1rem=40px)에서 옆으로 넘치지 않는지 확인
export async function narrow({ postId, box }) {
  const sizes = ["", "html{font-size:250%!important}"];
  await Promise.all(sizes.map(async (css, i) => {
    const p = await open(1, { viewport: { width: i ? 390 : 320, height: 700 } });
    const o = await open(9, { viewport: { width: i ? 390 : 320, height: 700 } });
    for (const [pg, url] of [...["/", "/buddy", "/meet", "/memory", "/welfare", "/scam", "/games", `/posts/${postId}`, "/people/1", "/friends", "/letters", "/inbox", box, "/settings", "/demo", "/care", "/book", "/verify", "/onboarding"].map((u) => [p, u]), [o, "/admin"]]) {
      if (url === "/onboarding") await talker(pg);
      await pg.goto(url);
      await pg.locator("h1, article, ol").first().waitFor();
      // 친구 요청 상자는 받은 요청이 있을 때만 펼칠 수 있다
      if (url === "/friends") for (const c of ["blocked", "finder"]) { const box = pg.locator(`[aria-controls=${c}]`); if (c === "blocked" || await box.count()) await box.click(); }
      if (url === "/memory") { await btn(pg, "이 주제로 이야기하기").waitFor(); if (i) await btn(pg, "글쓰기").click(); }
      // 맨 윗줄은 홈에만 있고, '뒤로' 버튼은 하단 메뉴가 없는 봄이와 이야기하기에만 있다
      assert.equal(await pg.locator("header").count(), url === "/" ? 1 : 0, `${url} 맨 윗줄`);
      assert.equal(await pg.getByText("뒤로", { exact: true }).count(), url === "/buddy" ? 1 : 0, `${url} 뒤로`);
      if (url === "/settings") {
        assert.equal(await pg.locator("main button, main summary").last().textContent(), "또봄 떠나기"); // 맨 아래에 그대로 보인다
        assert.equal(await pg.getByText(/약 챙기기|계정 관리|차단한 이웃/).count(), 0);
        if (!i) await shot(pg, "settings");
        // 사진과 이름, 그 아래 자녀 연락처와 맨 아래 떠나기만 먼저 보이고 나머지는 접혀 있다
        assert.equal(await pg.locator("details[open]").count(), 0);
        if (i) assert.ok((await btn(pg, "내 정보 고치기").boundingBox()).y < (await pg.getByRole("link", { name: "자녀 안부 알림" }).boundingBox()).y);
        for (const f of await pg.locator("details > summary").all()) await f.click();
        if (!i) await shot(pg, "settings-open");
        await btn(pg, "또봄 떠나기").waitFor();
        await btn(pg, "내 정보 고치기").click();
        if (css) await pg.addStyleTag({ content: css });
        assert.ok(await pg.getByRole("dialog").evaluate((e) => e.scrollWidth <= e.clientWidth && e.getBoundingClientRect().right <= innerWidth), "내 정보 팝업 넘침");
        await shot(pg, `settings-popup-${i ? "200" : "320"}`);
        await pg.goBack(); // 휴대폰 뒤로 가기로도 닫힌다
        await pg.getByRole("dialog").waitFor({ state: "detached" });
      }
      if (url === "/onboarding") {
        for (const said of ["네", "가라고 불러 주세요", "바둑을 둬요", "해운대구요", "아무나 괜찮아요"]) await tell(pg, said);
        await pg.getByText("지금 말씀하세요").waitFor(); // 마지막 질문까지 답하면 바로 들어가므로 그 앞에서 본다
      }
      if (css) await pg.addStyleTag({ content: css });
      // 팀 규칙: 버튼은 48px 이상(또봄/CLAUDE.md의 시니어 UI/UX 규칙 7번)
      const r = await pg.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll(".btn")].filter((x) => x.offsetParent && x.getBoundingClientRect().height < 48).length }));
      // 팀 규칙: 글자는 최소 14pt(약 19px)
      const tiny = await pg.evaluate(() => {
        const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        const found = [];
        while (walk.nextNode()) {
          const e = walk.currentNode.parentElement;
          if (walk.currentNode.data.trim() && e.checkVisibility() && !e.closest("svg, .sr-only, script, style, nextjs-portal, next-route-announcer") && parseFloat(getComputedStyle(e).fontSize) < 18.9) found.push(e.textContent.slice(0, 20));
        }
        return found;
      });
      if (tiny.length) problems.push(`${i ? "200%" : "320px"} ${url}: 작은 글자 ${tiny.join(" / ")}`);
      if (r.over > 0 || r.small) problems.push(`${i ? "200%" : "320px"} ${url}: 넘침 ${r.over}px, 작은 버튼 ${r.small}개`);
      // 버튼과 링크 안의 그림이 테두리 밖으로 나와 옆 것과 겹치지 않는지
      const spill = await pg.evaluate(() => [...document.querySelectorAll("a svg, button svg, a svg + *, a :has(> svg)")].filter((e) => {
        const box = e.closest("a, button").getBoundingClientRect(), r = e.getBoundingClientRect();
        return r.width && (r.left < box.left - 1 || r.right > box.right + 1);
      }).length);
      const broken = await pg.evaluate(async () => { const all = [...document.images]; await Promise.all(all.map((x) => x.decode().catch(() => {}))); return all.filter((x) => !x.naturalWidth).map((x) => x.src); });
      if (broken.length) problems.push(`${url}: 깨진 그림 ${broken.join(", ")}`);
      if (spill) problems.push(`${i ? "200%" : "320px"} ${url}: 버튼 밖으로 나온 그림 ${spill}개`);
      if (["/", "/buddy", "/meet", "/onboarding"].includes(url)) await shot(pg, `${url === "/" ? "home" : url.slice(1)}-${i ? "200" : "320"}`);
    }
  }));
  assert.deepEqual(problems, []);
  ok("320px와 글자 200%에서 넘침 없음, 글자 19px 이상, 브라우저 오류 없음");
}
