import { createHmac, timingSafeEqual } from "node:crypto";
import { ApiError, getUser } from "./api.ts";
import { one, run, type DB } from "./db.ts";
import { dropMember, mine, save, saveJoined, send, stores } from "./members.ts";

// 가입한 회원의 인생 이야기를 Supabase의 book 표(supabase/book.sql)에 둔다. 서버가 쉬거나 여러 대로 나뉘어도 글이 남는다.
// 읽거나 고치기 전에 pullBook으로 이 서버의 SQLite를 맞추고, 고친 뒤 pushBook으로 보낸다. 키가 없거나, 예시 회원이거나, 보관에 동의하지 않았으면 SQLite만 쓴다.
type Row = { text: string; covered: string; shared: number; updated_at: number; synced: number };
type Far = { text: string; covered: string[]; shared: boolean; updated_at: string };
const local = (db: DB, id: number) => one<Row>(db, "SELECT * FROM book WHERE user_id=?", id);
const good = (status: number) => status >= 200 && status < 300;
// 표를 아직 만들지 않았으면 404다. 이때는 SQLite만 쓴다.
const noTable = (status: number) => status === 404 && (console.error("Supabase에 book 표가 없어요. supabase/book.sql을 실행해 주세요."), true);

export async function pullBook(db: DB, id: number) {
  if (!stores(db, id)) return;
  const { status, json } = await send("GET", `/book?user_id=eq.${id}&select=text,covered,shared,updated_at`);
  if (noTable(status)) return;
  if (!good(status) || !Array.isArray(json)) throw new ApiError(503, "지금은 인생 이야기를 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.");
  const far = json[0] as Far | undefined;
  if (far) {
    run(db, "INSERT INTO book (user_id, text, covered, shared, updated_at, synced) VALUES (?,?,?,?,?,1) ON CONFLICT (user_id) DO UPDATE SET text=excluded.text, covered=excluded.covered, shared=excluded.shared, updated_at=excluded.updated_at, synced=1", id, far.text, JSON.stringify(far.covered), far.shared ? 1 : 0, Date.parse(far.updated_at));
    return;
  }
  // 저쪽에 없다. 보낸 적이 있으면 다른 서버에서 지우신 것이고, 없으면 이 기능을 넣기 전에 적은 글이라 올린다.
  if (local(db, id)?.synced) run(db, "DELETE FROM book WHERE user_id=?", id);
  else if (local(db, id)) await pushBook(db, id);
}

// 보내지 못하면 false다. 다음에 pullBook을 부를 때 저쪽의 글로 돌아간다.
export async function pushBook(db: DB, id: number): Promise<boolean> {
  const b = local(db, id);
  if (!stores(db, id) || !b) return true;
  const put = async () => (await send("POST", "/book?on_conflict=user_id", { user_id: id, text: b.text, covered: JSON.parse(b.covered), shared: !!b.shared, updated_at: new Date(b.updated_at).toISOString() }, "resolution=merge-duplicates,return=minimal")).status;
  let status = await put();
  if (status === 409) { await save(db, id); status = await put(); } // 가입할 때 회원 정보를 쌓지 못했으면 먼저 쌓는다
  if (noTable(status)) return true;
  if (good(status)) run(db, "UPDATE book SET synced=1 WHERE user_id=?", id);
  return good(status);
}

// 여기서 먼저 지운다. 지우지 못했으면 글이 남으므로 지운 것으로 하지 않는다.
export async function dropBook(id: number) {
  if (!mine(id)) return;
  const { status } = await send("DELETE", `/book?user_id=eq.${id}`);
  if (!good(status) && !noTable(status)) throw new ApiError(503, "지금은 글을 지우지 못했어요. 잠시 뒤 다시 눌러 주세요.");
}

// 보관 동의를 바꾼다. 거두면 바깥에 둔 가입 정보와 글을 먼저 지우고, 지우지 못했으면 거둔 것으로 하지 않는다. 이 서버의 글은 남는다.
export async function setStore(db: DB, id: number, on: boolean) {
  const u = getUser(db, id);
  if (!u || !mine(id)) throw new ApiError(422, "지금은 정보를 따로 보관하지 않아요.");
  if (on === !!u.store_at) return;
  run(db, "UPDATE users SET store_at=? WHERE id=?", on ? Date.now() : null, id); // 거둘 때는 먼저 꺼서, 지우는 사이에 새로 보내지 않게 한다
  if (on) { await saveJoined(db, id, u.nick); await pushBook(db, id); return; }
  try {
    await dropMember(id);
  } catch (e) {
    run(db, "UPDATE users SET store_at=? WHERE id=?", u.store_at, id);
    throw e;
  }
  run(db, "UPDATE book SET synced=0 WHERE user_id=?", id);
}

// 회원 번호는 이웃 화면의 주소에 보이므로 번호만으로는 본인이라고 볼 수 없다. 가입한 브라우저에 서버만 만들 수 있는 표시를 주고 확인한다.
export const seal = (id: number) => createHmac("sha256", process.env.SUPABASE_SECRET_KEY || "").update(`ttobom-member:${id}`).digest("base64url");
export const sealed = (id: number, given: string | undefined) => {
  if (!mine(id)) return true; // 키가 없거나 예시 회원이면 바깥에 둔 글이 없다
  const [a, b] = [Buffer.from(seal(id)), Buffer.from(given ?? "")];
  return a.length === b.length && timingSafeEqual(a, b);
};
