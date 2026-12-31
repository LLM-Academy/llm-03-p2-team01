import { randomUUID } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import { ApiError } from "./api.ts";
import { one, openDb, type DB } from "./db.ts";
import { work } from "./real.ts";

// 실제 사용자의 자료를 Supabase에 두는 곳(supabase/real.sql). Vercel의 서버는 여러 대이고 저장한 것이 사라지므로 서버에는 아무것도 남기지 않는다.
// 회원, 글, 편지, 친구를 담은 SQLite 파일 하나를 state 표에 두고, 요청마다 꺼내 쓰고 바뀌었으면 다시 넣는다. 넣을 때 그사이 다른 요청이 먼저 바꿨으면 새 자료로 처음부터 다시 한다.
// 수십 명이 쓰는 시험에 맞춘 방식이다. 사용자가 많아지면 표를 나눠 옮겨야 한다.
const TRIES = 8;
const busy = () => new ApiError(503, "지금은 연결이 어려워요. 잠시 뒤 다시 눌러 주세요.");

async function ask(method: string, query: string, body?: object, prefer = "return=minimal") {
  const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env;
  if (!url || !key) { console.error("SUPABASE_URL과 SUPABASE_SECRET_KEY가 필요해요."); throw busy(); }
  let res: Response;
  try {
    res = await fetch(`${url.replace(/\/+$/, "")}/rest/v1/${query}`, {
      method, cache: "no-store", signal: AbortSignal.timeout(10_000), body: body && JSON.stringify(body),
      headers: { apikey: key, "Content-Type": "application/json", Prefer: prefer },
    });
  } catch {
    console.error("Supabase에 연결하지 못했어요:", method);
    throw busy();
  }
  if (!res.ok) { console.error("Supabase 실패:", method, res.status); throw busy(); }
  const text = await res.text();
  return (text ? JSON.parse(text) : []) as Record<string, unknown>[];
}

// 같은 서버가 방금 읽은 것은 다시 내려받지 않는다. 버전이 그대로인지는 늘 확인한다.
let kept: { version: number; file: Buffer } | undefined;
async function load() {
  const rows = await ask("GET", `state?id=eq.1&select=version${kept ? "" : ",data"}`);
  if (!rows.length) { console.error("state 표에 줄이 없어요. supabase/real.sql을 실행해 주세요."); throw busy(); }
  let row = rows[0];
  if (kept && kept.version === row.version) return kept;
  if (row.data === undefined) [row] = await ask("GET", "state?id=eq.1&select=version,data");
  return (kept = { version: Number(row.version), file: row.data ? gunzipSync(Buffer.from(String(row.data), "base64")) : Buffer.alloc(0) });
}
async function push(version: number, file: Buffer) {
  const rows = await ask("PATCH", `state?id=eq.1&version=eq.${version}&select=version`, { version: version + 1, data: gzipSync(file).toString("base64"), updated_at: new Date().toISOString() }, "return=representation");
  if (!rows.length) return false;
  kept = { version: version + 1, file };
  return true;
}
const changes = (db: DB) => one<{ n: number }>(db, "SELECT total_changes() n")!.n;

// fn은 다시 불릴 수 있다. 바깥에 남는 일(AI, 파일)은 once로 감싼다.
export async function transact<T>(fn: () => Promise<T>): Promise<T> {
  const done = new Map<string, Promise<unknown>>();
  for (let n = 0; n < TRIES; n++) {
    if (n) await new Promise((r) => setTimeout(r, Math.random() * 60 * 2 ** Math.min(n, 4)));
    const { version, file } = await load();
    const at = path.join(os.tmpdir(), `ttobom-${randomUUID()}.sqlite`);
    fs.writeFileSync(at, file, { mode: 0o600 });
    let db: DB | undefined;
    try {
      db = openDb(at, true);
      const before = changes(db);
      const drops: string[] = [];
      const out = await work.run({ db, drops, done }, fn);
      const changed = changes(db) !== before;
      db.close();
      db = undefined;
      if (changed && !(await push(version, fs.readFileSync(at)))) continue;
      // 자료에서 빠진 뒤에 지운다. 지우지 못해도 아무도 열 수 없지만, 남은 것을 알 수 있게 적는다.
      for (const f of drops) await ask("DELETE", `files?name=eq.${f}`).catch(() => console.error("파일을 지우지 못했어요:", f));
      return out;
    } finally {
      db?.close();
      fs.rmSync(at, { force: true });
    }
  }
  throw busy();
}

// 사진과 목소리
export const putFile = async (name: string, buf: Buffer) => { await ask("POST", "files", { name, data: buf.toString("base64") }); };
export async function getFile(name: string) {
  const [row] = await ask("GET", `files?name=eq.${name}&select=data`);
  if (!row) throw new ApiError(404, "파일을 찾지 못했어요.");
  return Buffer.from(String(row.data), "base64");
}
