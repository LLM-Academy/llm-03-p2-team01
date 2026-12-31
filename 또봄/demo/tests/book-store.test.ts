import assert from "node:assert/strict";
import http from "node:http";
import { after, before, beforeEach, test } from "node:test";
import { ApiError, getUser, join, keepBook } from "../lib/api.ts";
import { dropBook, pullBook, pushBook, seal, sealed, setStore } from "../lib/book-store.ts";
import { one, openDb, run, type DB } from "../lib/db.ts";

// Supabase를 흉내 낸 서버. members에 없는 회원의 글은 409, 표가 없으면 404를 준다
type Far = { user_id: number; text: string; covered: string[]; shared: boolean; updated_at: string };
let members: number[] = [], books: Far[] = [], calls: string[] = [], broken = false, table = true;
const fake = http.createServer((req, res) => {
  let body = "";
  req.on("data", (d) => (body += d)).on("end", () => {
    const u = new URL(req.url!, "http://x"), t = u.pathname.split("/").at(-1);
    calls.push(`${req.method} ${t}`);
    if (broken) return res.writeHead(500).end();
    if (t === "members" && req.method === "DELETE") { members = []; books = []; return res.writeHead(204).end(); }
    if (t === "members") { members.push(JSON.parse(body).id); return res.writeHead(201).end(); }
    if (!table) return res.writeHead(404).end("{}");
    const mine = (b: Far) => `eq.${b.user_id}` === u.searchParams.get("user_id");
    if (req.method === "GET") return res.writeHead(200).end(JSON.stringify(books.filter(mine)));
    if (req.method === "DELETE") { books = books.filter((b) => !mine(b)); return res.writeHead(204).end(); }
    const row = JSON.parse(body) as Far;
    if (!members.includes(row.user_id)) return res.writeHead(409).end("{}");
    books = [...books.filter((b) => b.user_id !== row.user_id), row];
    res.writeHead(201).end();
  });
});
let db: DB, id: number;
before(() => new Promise<void>((r) => fake.listen(0, "127.0.0.1", r)));
after(() => { fake.close(); delete process.env.SUPABASE_URL; delete process.env.SUPABASE_SECRET_KEY; });
beforeEach(() => {
  members = []; books = []; calls = []; broken = false; table = true;
  process.env.SUPABASE_URL = `http://127.0.0.1:${(fake.address() as { port: number }).port}`;
  process.env.SUPABASE_SECRET_KEY = "sb_secret_test";
  db = openDb(":memory:");
  id = join(db, { nick: "동백", interests: ["노래"], relation: ["말벗"], gu: "해운대구", over65: true, store: true });
  run(db, "UPDATE users SET talk_at=1 WHERE id=?", id);
});
const text = (d = db) => one<{ text: string }>(d, "SELECT text FROM book WHERE user_id=?", id)?.text;
const write = (old: string, now: string) => assert.equal(keepBook(db, id, old, { text: now, covered: [] }), true);
const is503 = (e: unknown) => e instanceof ApiError && e.status === 503;

test("인생 이야기를 보내고, 자료가 비어 있는 다른 서버에서도 불러온다", async () => {
  write("", "영도에서 자랐다.");
  assert.equal(await pushBook(db, id), true); // 회원 정보가 없으면 먼저 쌓고 다시 보낸다
  assert.deepEqual(calls, ["POST book", "POST members", "POST book"]);
  assert.deepEqual([books[0].text, books[0].shared], ["영도에서 자랐다.", false]);
  const other = openDb(":memory:");
  run(other, "INSERT INTO users (id, nick, cohort, store_at, created_at) VALUES (?, '동백', 'demo', 1, 1)", id);
  await pullBook(other, id);
  assert.equal(text(other), "영도에서 자랐다.");
});

test("다른 서버에서 고치거나 지우면 따르고, 보낸 적 없는 글은 올린다", async () => {
  write("", "하나.");
  await pullBook(db, id); await pullBook(db, id);
  assert.equal(books[0].text, "하나.");
  books[0] = { ...books[0], text: "하나. 둘.", shared: true };
  await pullBook(db, id);
  assert.equal(text(), "하나. 둘.");
  books = [];
  await pullBook(db, id);
  assert.equal(text(), undefined); // 지우신 글이 되살아나지 않는다
});

test("연결이 안 되면 적거나 지운 것으로 하지 않는다", async () => {
  write("", "하나."); members = [id]; await pushBook(db, id);
  broken = true;
  write("하나.", "하나. 둘.");
  assert.equal(await pushBook(db, id), false);
  await assert.rejects(pullBook(db, id), is503);
  await assert.rejects(dropBook(id), is503);
  broken = false;
  await pullBook(db, id);
  assert.equal(text(), "하나.");
  await dropBook(id);
  assert.equal(books.length, 0);
});

test("키나 표가 없거나 예시 회원이면 SQLite만 쓴다", async () => {
  write("", "하나.");
  await pullBook(db, 1); await pushBook(db, 1); await dropBook(1);
  assert.equal(calls.length, 0);
  table = false;
  await pullBook(db, id); await dropBook(id);
  assert.deepEqual([await pushBook(db, id), text()], [true, "하나."]);
  delete process.env.SUPABASE_SECRET_KEY; calls = [];
  await pullBook(db, id); await dropBook(id);
  assert.deepEqual([await pushBook(db, id), calls.length, sealed(id, undefined)], [true, 0, true]);
});

test("회원 번호만 알아서는 남의 인생 이야기를 열 수 없다", () => {
  assert.deepEqual([sealed(id, seal(id)), sealed(id, undefined), sealed(id, "x"), sealed(id, seal(id + 1)), sealed(1, undefined)], [true, false, false, false, true]);
});

test("보관에 동의하지 않으면 보내지 않고, 거두면 바깥 것만 지운다", async () => {
  write("", "하나."); await pushBook(db, id);
  broken = true;
  await assert.rejects(setStore(db, id, false), is503);
  assert.ok(getUser(db, id)!.store_at); // 지우지 못했으면 거둔 것으로 하지 않는다
  broken = false;
  await setStore(db, id, false);
  assert.deepEqual([members, books, text(), getUser(db, id)!.store_at], [[], [], "하나.", null]);
  calls = [];
  await pullBook(db, id); await pushBook(db, id);
  assert.deepEqual([calls.length, text()], [0, "하나."]);
  await setStore(db, id, true);
  await pullBook(db, id);
  assert.deepEqual([members, books[0].text, text()], [[id], "하나.", "하나."]);
  await assert.rejects(setStore(db, 1, true), (e) => e instanceof ApiError && e.status === 422); // 예시 회원
});
