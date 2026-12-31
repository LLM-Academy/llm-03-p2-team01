import assert from "node:assert/strict";
import http from "node:http";
import { after, before, beforeEach, test } from "node:test";
import { getUser, handle, invitedUser, join, joinInvited } from "../lib/api.ts";
import { all, insert, one, openDb, run, type DB } from "../lib/db.ts";
import { addInvite, inviteOf, renewInvite, stopInvite } from "../lib/invites.ts";
import { once, work } from "../lib/real.ts";
import { getFile, putFile, transact } from "../lib/state.ts";

// state와 files 표를 흉내 낸 서버. 버전이 맞을 때만 바꾼다
let row = { version: 0, data: "" }, files = new Map<string, string>(), broken = false;
const fake = http.createServer((req, res) => {
  let body = "";
  req.on("data", (d) => (body += d)).on("end", () => {
    const u = new URL(req.url!, "http://x"), q = u.searchParams, name = q.get("name")?.slice(3) ?? "";
    if (broken) return res.writeHead(500).end();
    if (u.pathname.endsWith("/files")) {
      if (req.method === "POST") { const f = JSON.parse(body); files.set(f.name, f.data); return res.writeHead(201).end(); }
      if (req.method === "DELETE") { files.delete(name); return res.writeHead(204).end(); }
      return res.end(JSON.stringify(files.has(name) ? [{ data: files.get(name) }] : []));
    }
    if (req.method === "GET") return res.end(JSON.stringify([row]));
    if (q.get("version") !== `eq.${row.version}`) return res.end("[]");
    row = JSON.parse(body);
    res.end(JSON.stringify([{ version: row.version }]));
  });
});
const env = { ...process.env };
before(() => new Promise<void>((r) => fake.listen(0, "127.0.0.1", r)));
after(() => { fake.close(); process.env = env; });
beforeEach(() => {
  // 전에 읽은 버전과 겹치지 않게 번호를 이어 간다
  row = { version: row.version + 1, data: "" }; files = new Map(); broken = false;
  Object.assign(process.env, { TTOBOM_REAL: "1", SUPABASE_URL: `http://127.0.0.1:${(fake.address() as { port: number }).port}`, SUPABASE_SECRET_KEY: "sb_secret_test" });
});
const db = () => work.getStore()!.db;
const who = (nick: string) => ({ nick, interests: ["산책"], over65: true });
const enter = (d: DB, nick: string) => {
  const { token } = addInvite(d, nick);
  run(d, "UPDATE invites SET agreed_at=1");
  return { token, id: joinInvited(d, inviteOf(d, token)!, who(nick)) };
};

test("가상 회원 없이 시작하고, 저장한 것이 다음 요청에 남는다", async () => {
  assert.equal(await transact(async () => all(db(), "SELECT id FROM users").length + all(db(), "SELECT id FROM posts").length), 0);
  const id = await transact(async () => join(db(), who("동백")));
  assert.equal(await transact(async () => getUser(db(), id)!.nick), "동백");
});

test("동시에 써도 모두 남고, 읽기만 하면 다시 저장하지 않는다", async () => {
  const id = await transact(async () => enter(db(), "동백").id);
  const from = row.version;
  await Promise.all([1, 2, 3, 4, 5].map((n) => transact(async () => insert(db(), "events", { user_id: id, name: `n${n}`, target: null, created_at: n }))));
  assert.equal(await transact(async () => one<{ n: number }>(db(), "SELECT COUNT(DISTINCT name) n FROM events")!.n), 5);
  assert.equal(row.version, from + 5);
});

test("겹쳐서 다시 할 때 AI와 파일은 한 번만 한다", async () => {
  const id = await transact(async () => enter(db(), "동백").id);
  let runs = 0, calls = 0;
  await transact(async () => {
    const text = await once("ai", async () => `답${++calls}`);
    if (!runs++) row = { ...row, version: row.version + 1 }; // 그사이 다른 서버가 먼저 바꿨다
    insert(db(), "events", { user_id: id, name: text, target: null, created_at: 1 });
  });
  assert.deepEqual([runs, calls], [2, 1]);
});

test("저장하지 못하면 된 것처럼 대답하지 않는다", async () => {
  broken = true;
  await assert.rejects(transact(async () => 1), /연결이 어려워요/);
});

test("지운 사진은 바깥에서도 지운다", async () => {
  const name = "00000000-0000-4000-8000-000000000001";
  await putFile(name, Buffer.from("사진"));
  assert.equal((await getFile(name)).toString(), "사진");
  const id = await transact(async () => { const id = enter(db(), "동백").id; const m = insert(db(), "media", { user_id: id, file: name, mime: "image/jpeg", ms: 0, purpose: "photo", created_at: 1 }); run(db(), "UPDATE users SET photo_id=? WHERE id=?", m, id); return id; });
  await transact(async () => handle(db(), getUser(db(), id), "DELETE", ["me", "photo"]));
  assert.equal(files.size, 0);
});

test("초대 링크: 원문을 남기지 않고, 한 분만 가입하며, 막거나 바꿀 수 있다", () => {
  const d = openDb(":memory:", true);
  const { token, id } = enter(d, "동백");
  assert.ok(!JSON.stringify(all(d, "SELECT * FROM invites")).includes(token));
  assert.equal(invitedUser(d, inviteOf(d, token)!)!.id, id);
  assert.throws(() => joinInvited(d, inviteOf(d, token)!, who("다른이")), /이미 들어오셨어요/);
  for (const bad of [undefined, "", String(id), "x".repeat(32)]) assert.equal(inviteOf(d, bad), undefined);
  const next = renewInvite(d, 1)!.token;
  assert.deepEqual([inviteOf(d, token), inviteOf(d, next)!.user_id], [undefined, id]);
  assert.ok(stopInvite(d, 1));
  assert.equal(inviteOf(d, next), undefined);
  const { token: fresh } = addInvite(d, "새 분");
  assert.throws(() => joinInvited(d, inviteOf(d, fresh)!, who("새분")), /동의/);
});

test("신분증 없이 동의만으로 이웃과 만나고, 자녀 알림과 시연 기능은 막는다", () => {
  const d = openDb(":memory:", true);
  const { id } = enter(d, "동백");
  const call = (m: string, p: string, b = {}) => handle(d, getUser(d, id), m, p.split("/"), b) as Record<string, unknown>;
  const post = { room: "free", text: "안녕하세요", key: "12345678" };
  assert.throws(() => call("POST", "posts", post), /먼저 동의/);
  call("POST", "me/agree", { share: true });
  call("POST", "posts", post);
  for (const p of ["care", "care/demo", "me/id-sample"]) assert.throws(() => call("POST", p, {}), { status: 403 });
  assert.throws(() => call("POST", "admin/invites", { label: "몰래" }), { status: 403 });
  // 떠나면 링크의 동의도 지워 다시 받는다
  call("DELETE", "me");
  assert.deepEqual({ ...one<object>(d, "SELECT user_id, agreed_at FROM invites") }, { user_id: null, agreed_at: null });
});
