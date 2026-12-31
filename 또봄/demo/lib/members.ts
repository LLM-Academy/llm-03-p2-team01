import { ApiError, freeNick, getUser, snapshot } from "./api.ts";
import { run, type DB } from "./db.ts";
import { real } from "./real.ts";

// 가입 정보를 Supabase의 members 표(supabase/members.sql)에 쌓는다. 인생 이야기는 book-store.ts에 있다. 화면은 지금처럼 SQLite를 읽는다.
// SUPABASE_URL과 SUPABASE_SECRET_KEY가 없으면 아무것도 보내지 않는다. 예시 회원과 운영자(1000번 아래)도 보내지 않는다.
// 가입할 때나 설정에서 보관에 동의한 회원(store_at)의 것만 보낸다. 지우는 것은 동의와 상관없이 한다.
const conf = () => {
  if (real()) return null; // 모두 lib/state.ts에 둔다
  const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env;
  return url && key ? { url: `${url.replace(/\/+$/, "")}/rest/v1`, key } : null;
};
export const mine = (id: number) => id >= 1000 && !!conf();
export const stores = (db: DB, id: number) => mine(id) && !!getUser(db, id)?.store_at;

// 답이 없거나 연결하지 못하면 0이다. 회원 정보와 키는 기록에 남기지 않는다.
export async function send(method: string, query: string, body?: object, prefer = ""): Promise<{ status: number; json: unknown }> {
  const { url, key } = conf()!;
  try {
    // 새 비밀 키(sb_secret_)는 apikey로만 보낸다. Authorization에 넣으면 거절된다.
    const res = await fetch(`${url}${query}`, {
      method, signal: AbortSignal.timeout(4000), body: body && JSON.stringify(body),
      headers: { apikey: key, "Content-Type": "application/json", ...(prefer ? { Prefer: prefer } : {}) },
    });
    if (!res.ok && res.status !== 409) console.error("Supabase 실패:", method, res.status);
    return { status: res.status, json: method === "GET" && res.ok ? await res.json() : null };
  } catch {
    console.error("Supabase에 연결하지 못했어요:", method);
    return { status: 0, json: null };
  }
}

// 있으면 고치고 없으면 넣는다. 다른 회원이 같은 별명을 쓰면 409다.
export async function save(db: DB, id: number) {
  const u = getUser(db, id)!;
  const { nick, interests, relation, gu } = snapshot(u);
  return (await send("POST", "/members?on_conflict=id", { id, nick, interests, relation, gu, joined_at: new Date(u.created_at).toISOString(), updated_at: new Date().toISOString() }, "resolution=merge-duplicates,return=minimal")).status;
}
// 가입한 회원을 쌓는다. 서버가 여러 대라 이 서버에 없는 회원과 별명이 겹칠 수 있으므로, 쌓인 별명까지 보고 번호를 붙인다.
// 저장하지 못해도 가입은 막지 않는다.
export async function saveJoined(db: DB, id: number, wanted: string) {
  if (!stores(db, id)) return;
  for (let k = 0; k < 3 && (await save(db, id)) === 409; k++) {
    const { json } = await send("GET", `/members?select=nick&nick=like.${encodeURIComponent(wanted.slice(0, 7))}*`);
    const taken = new Set((Array.isArray(json) ? json : []).map((r: { nick: string }) => r.nick));
    run(db, "UPDATE users SET nick=? WHERE id=?", freeNick(db, wanted, (n) => taken.has(n)), id);
  }
}
// 설정에서 고친 것을 맞춘다. 별명이 겹치면 별명만 되돌리고 알린다.
export async function saveEdited(db: DB, id: number, before: string) {
  if (!stores(db, id) || (await save(db, id)) !== 409) return;
  run(db, "UPDATE users SET nick=? WHERE id=?", before, id);
  await save(db, id);
  throw new ApiError(409, "이미 있는 별명이에요. 다른 별명을 적어 주세요.");
}
// 떠나는 회원은 여기서 먼저 지운다. 인생 이야기(book)도 함께 지워진다. 지우지 못했으면 정보가 남으므로 떠난 것으로 하지 않고 다시 하시게 한다.
export async function dropMember(id: number) {
  if (!mine(id)) return;
  const { status } = await send("DELETE", `/members?id=eq.${id}`);
  if (status < 200 || status >= 300) throw new ApiError(503, "지금은 정보를 지우지 못했어요. 잠시 뒤 다시 눌러 주세요.");
}
