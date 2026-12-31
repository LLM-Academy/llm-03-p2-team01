import assert from "node:assert/strict";
import http from "node:http";
import { after, before, beforeEach, test } from "node:test";
import { ApiError, getUser, join } from "../lib/api.ts";
import { openDb, run, type DB } from "../lib/db.ts";
import { dropMember, saveEdited, saveJoined } from "../lib/members.ts";

// Supabase를 흉내 낸 서버. 별명이 겹치면 409를 준다
type Row = { id: number; nick: string; [k: string]: unknown };
let rows: Row[] = [], calls: { method: string; headers: http.IncomingHttpHeaders }[] = [], broken = false;
const fake = http.createServer((req, res) => {
  let body = "";
  req.on("data", (d) => (body += d)).on("end", () => {
    const q = new URL(req.url!, "http://x").searchParams;
    calls.push({ method: req.method!, headers: req.headers });
    if (broken) return res.writeHead(500).end();
    if (req.method === "GET") return res.writeHead(200).end(JSON.stringify(rows.filter((r) => r.nick.startsWith(q.get("nick")!.slice(5, -1))).map((r) => ({ nick: r.nick }))));
    if (req.method === "DELETE") { rows = rows.filter((r) => `eq.${r.id}` !== q.get("id")); return res.writeHead(204).end(); }
    const row = JSON.parse(body) as Row;
    if (rows.some((r) => r.nick === row.nick && r.id !== row.id)) return res.writeHead(409).end("{}");
    rows = [...rows.filter((r) => r.id !== row.id), row];
    res.writeHead(201).end();
  });
});
let db: DB;
before(() => new Promise<void>((r) => fake.listen(0, "127.0.0.1", r)));
after(() => { fake.close(); delete process.env.SUPABASE_URL; delete process.env.SUPABASE_SECRET_KEY; });
beforeEach(() => {
  rows = []; calls = []; broken = false;
  process.env.SUPABASE_URL = `http://127.0.0.1:${(fake.address() as { port: number }).port}/`;
  process.env.SUPABASE_SECRET_KEY = "sb_secret_test";
  db = openDb(":memory:");
});
const add = async (nick: string) => { const id = join(db, { nick, interests: ["노래"], relation: ["말벗"], gu: "해운대구", over65: true, store: true }); await saveJoined(db, id, nick); return id; };
const nick = (id: number) => getUser(db, id)!.nick;

test("가입 정보 다섯 가지만 쌓고, 비밀 키는 apikey로만 보낸다", async () => {
  const id = await add("동백");
  const { joined_at, updated_at, ...row } = rows[0];
  assert.deepEqual(row, { id, nick: "동백", interests: ["노래"], relation: ["말벗"], gu: "해운대구" });
  assert.ok(Date.parse(joined_at as string) && Date.parse(updated_at as string));
  assert.deepEqual([calls[0].headers.apikey, calls[0].headers.authorization], ["sb_secret_test", undefined]);
});

test("다른 서버에서 가입한 회원과 별명이 겹쳐도 번호를 붙인다", async () => {
  rows = [{ id: 5000, nick: "동백" }, { id: 5001, nick: "동백2" }];
  const id = await add("동백");
  assert.equal(nick(id), "동백3");
  assert.equal(rows.find((r) => r.id === id)!.nick, "동백3");
});

test("키가 없거나 예시 회원이면 보내지 않고, 저장하지 못해도 가입은 된다", async () => {
  await saveJoined(db, 1, "박금자"); await saveEdited(db, 1, "박금자"); await dropMember(1);
  delete process.env.SUPABASE_SECRET_KEY;
  await add("산까치");
  assert.equal(calls.length, 0);
  process.env.SUPABASE_SECRET_KEY = "sb_secret_test";
  broken = true;
  assert.equal(nick(await add("들국화")), "들국화");
});

test("고치면 맞추고, 겹치는 별명으로는 바꾸지 못하며, 떠나면 지운다", async () => {
  rows = [{ id: 5000, nick: "순이" }];
  const id = await add("동백");
  run(db, "UPDATE users SET nick='목련' WHERE id=?", id);
  await saveEdited(db, id, "동백");
  assert.equal(rows.find((r) => r.id === id)!.nick, "목련");
  run(db, "UPDATE users SET nick='순이' WHERE id=?", id);
  await assert.rejects(saveEdited(db, id, "목련"), (e) => e instanceof ApiError && e.status === 409);
  assert.equal(nick(id), "목련");
  broken = true;
  await assert.rejects(dropMember(id), (e) => e instanceof ApiError && e.status === 503); // 못 지웠으면 떠난 것으로 하지 않는다
  broken = false;
  await dropMember(id);
  assert.deepEqual(rows.map((r) => r.id), [5000]);
});
