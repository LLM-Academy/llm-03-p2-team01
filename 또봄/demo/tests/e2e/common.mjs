// [공통] 여러 화면에 걸친 규칙
import assert from "node:assert/strict";
import { open, btn, shot, ok, problems } from "./kit.mjs";

// '뒤로'는 늘 바로 앞 화면으로 가고, 열어 둔 단계는 그 단계만 닫는다
export async function backward() {
  const k = await open(5);
  const back = k.locator("header").getByText("뒤로");
  const at = (u) => k.waitForURL((x) => x.pathname === u);
  await k.goto("/memory");
  await k.locator("main article").filter({ has: k.getByRole("button", { name: /^꽃 / }) }).last().getByRole("link", { name: /^댓글/ }).click();
  await k.waitForURL(/posts/); // 바로 쓰는 화면이 열린다
  const box = k.locator("main textarea");
  const asks = k.getByText("그만 쓰실까요?");
  // 쓴 내용이 있을 때만 묻고, 이어서 쓰면 그대로 남는다. 뒤로를 누르면 바로 목록으로 간다
  await btn(k, "직접 작성할게요").click();
  await box.fill("저도 그래요");
  await back.click();
  await asks.waitFor();
  await shot(k, "back");
  await btn(k, "이어서 쓸게요").click();
  assert.equal(await box.inputValue(), "저도 그래요");
  await back.click();
  await btn(k, "그만 쓸게요").click();
  await at("/memory");
  await k.locator("main article").filter({ has: k.getByRole("button", { name: /^꽃 / }) }).last().getByRole("link", { name: /^댓글/ }).click();
  await k.waitForURL(/posts/); // 바로 쓰는 화면이 열린다
  await btn(k, "직접 작성할게요").click();
  await back.click();
  await at("/memory");
  await back.waitFor({ state: "detached" });
  await k.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link", { name: "홈" }).click(); // 이야기방 목록에는 '뒤로'가 없다
  await at("/");
  await k.getByRole("link", { name: "이야기방" }).click();
  await btn(k, "글쓰기").click();
  await k.locator("#snap").waitFor({ state: "attached" });
  await btn(k, "사진 없이 쓰기").click();
  await btn(k, "직접 작성할게요").click();
  await box.fill("장기를 좋아해요");
  await back.click();
  await k.getByText("3단계 중 1단계").waitFor();
  await back.click();
  await btn(k, "그만 쓸게요").click();
  assert.equal(new URL(k.url()).pathname, "/memory");
  await btn(k, "글쓰기").waitFor();
  assert.equal(await back.count(), 0);
  await k.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link", { name: "홈" }).click(); // 이야기방 목록에는 '뒤로'가 없다
  await at("/");
  await k.getByRole("link", { name: /새 이웃 만나기/ }).click();
  // 휴대폰 뒤로 가기도 열린 칸만 닫고, 한 번 더 누르면 앞 화면으로 간다
  await btn(k, "신고·차단").click();
  await btn(k, "닫기").waitFor();
  await k.evaluate(() => history.back());
  await btn(k, "신고·차단").waitFor();
  assert.equal(new URL(k.url()).pathname, "/meet");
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
  await back.click();
  await asks.waitFor();
  // 주소로 바로 들어온 글도 나갈 곳이 있다
  await k.goto("/posts/12");
  await back.click();
  await at("/memory");
  ok("안쪽 화면의 뒤로");
}

// 가장 좁은 화면(320px)과 글자 200%(1rem=40px)에서 옆으로 넘치지 않는지 확인
export async function narrow({ postId, box }) {
  const sizes = ["", "html{font-size:250%!important}"];
  await Promise.all(sizes.map(async (css, i) => {
    const p = await open(1, { viewport: { width: i ? 390 : 320, height: 700 } });
    const o = await open(9, { viewport: { width: i ? 390 : 320, height: 700 } });
    for (const [pg, url] of [...["/", "/buddy", "/meet", "/memory", "/welfare", "/scam", "/games", `/posts/${postId}`, "/people/1", "/friends", "/letters", "/inbox", box, "/festival", "/settings", "/demo", "/care", "/book", "/verify", "/onboarding"].map((u) => [p, u]), [o, "/admin"]]) {
      await pg.goto(url);
      await pg.locator("h1, article, ol").first().waitFor();
      // 친구 요청 상자는 받은 요청이 있을 때만 펼칠 수 있다
      if (url === "/friends") for (const c of ["blocked", "finder"]) { const box = pg.locator(`[aria-controls=${c}]`); if (c === "blocked" || await box.count()) await box.click(); }
      if (url === "/memory") { await btn(pg, "이 주제로 이야기하기").waitFor(); if (i) await btn(pg, "글쓰기").click(); }
      if (url === "/festival") { await btn(pg, "다정한").or(btn(pg, "할머니")).first().waitFor(); if (css) await pg.addStyleTag({ content: css }); assert.ok(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "모습 고르기 넘침"); await btn(pg, "다정한").or(btn(pg, "든든한")).first().click(); assert.ok(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "꾸미기 넘침"); await btn(pg, "잔치 들어가기").click(); await pg.getByText("번째 무대").waitFor(); }
      assert.equal(await pg.locator("header").count(), ["/buddy", "/inbox", "/meet", "/friends", "/letters", "/settings", "/demo", "/admin", "/onboarding", "/book", "/games", "/welfare", box, ...(i ? [] : ["/memory"])].includes(url) ? 0 : 1, `${url} 맨 윗줄`);
      const inner = !["/", "/buddy", "/inbox", "/meet", "/friends", "/letters", "/settings", "/demo", "/admin", "/onboarding", "/book", "/games", "/welfare", box, ...(i ? [] : ["/memory"])].includes(url); // 글자 200%에서는 이야기방의 글쓰기를 열어 본다
      assert.equal(await pg.locator("header").getByText("뒤로").count(), inner ? 1 : 0, `${url} 뒤로`);
      if (url === "/settings") {
        assert.equal(await pg.locator("main button, main summary").last().textContent(), "또봄 떠나기"); // 맨 아래에 그대로 보인다
        assert.equal(await pg.getByText(/약 챙기기|계정 관리|차단한 이웃/).count(), 0);
        if (!i) await shot(pg, "settings");
        // 사진과 이름, 그 아래 자녀 연락처와 맨 아래 떠나기만 먼저 보이고 나머지는 접혀 있다
        assert.equal(await pg.locator("details[open]").count(), 0);
        if (i) assert.ok((await btn(pg, "내 정보 고치기").boundingBox()).y < (await pg.getByRole("link", { name: "자녀 연락처 등록" }).boundingBox()).y);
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
      if (url === "/onboarding") { await btn(pg, "네", true).click(); await pg.locator("#nick").fill("가"); await btn(pg, "다음").click(); await btn(pg, "바둑·장기", true).click(); await btn(pg, "다음").click(); await pg.locator("#gu").selectOption("해운대구"); await btn(pg, "다음").click(); for (const v of ["동네 친구", "산책 친구"]) await btn(pg, v).click(); await btn(pg, "다음").click(); await pg.getByText("동네 친구, 산책 친구").waitFor(); }
      if (css) await pg.addStyleTag({ content: css });
      const r = await pg.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll(".btn")].filter((x) => x.offsetParent && x.getBoundingClientRect().height < 56).length }));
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
      if (["/", "/buddy", "/meet", "/festival", "/onboarding"].includes(url)) await shot(pg, `${url === "/" ? "home" : url.slice(1)}-${i ? "200" : "320"}`);
    }
  }));
  assert.deepEqual(problems, []);
  ok("320px와 글자 200%에서 넘침 없음, 글자 19px 이상, 브라우저 오류 없음");
}
