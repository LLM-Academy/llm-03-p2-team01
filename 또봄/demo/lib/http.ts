import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { seal, sealed } from "./book-store";
import { ApiError, getUser, invitedUser, newsRead, restore, setNewsRead, snapshot } from "./api";
import { addDemoFriends, getDb } from "./db";
import { inviteOf, seen, type Invite } from "./invites";
import { real } from "./real";

// 로그인 없이 회원을 골라 들어가는 방식은 개발 서버와, 시연용으로 일부러 켠 배포(OPEN_DEMO=1)에서만 작동한다.
// 실제 회원을 받는 서비스에서는 절대 켜지 않는다. 누구나 박금자 화면을 쓸 수 있다.
export const OPEN = process.env.NODE_ENV === "production" && process.env.OPEN_DEMO === "1" && !real();
export const DEMO = (process.env.NODE_ENV !== "production" || OPEN) && !real();
// 시연용 배포의 로그인 쿠키 이름에는 번호를 붙인다. 번호를 올려 배포하면 그 전에 가입한 브라우저도 모두 가입 화면부터 시작한다.
const ROUND = OPEN ? "_2" : "";
export const COOKIE = `ttobom_demo_user${ROUND}`;

// 초대 링크로 들어온 표시. 링크의 값을 그대로 담으므로 화면의 코드가 읽지 못하게 한다. 들어올 때마다 기간이 새로 시작된다.
const PASS = "ttobom_pass";
export async function invited(): Promise<Invite | undefined> {
  return real() ? inviteOf(getDb(), (await cookies()).get(PASS)?.value) : undefined;
}
export async function givePass(token: string) {
  (await cookies()).set(PASS, token, { httpOnly: true, sameSite: "lax", path: "/", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 180 });
}
export async function currentUser() {
  if (real()) {
    const v = await invited();
    if (!v) return undefined;
    seen(getDb(), v);
    return invitedUser(getDb(), v);
  }
  const me = await whoami();
  if (OPEN && me) {
    const [id, ...news] = ((await cookies()).get(READ)?.value ?? "").split("~");
    setNewsRead(getDb(), me.id, id === String(me.id) ? news : []);
  }
  return me;
}
async function whoami() {
  if (!DEMO) return undefined;
  const jar = await cookies();
  const id = Number(jar.get(COOKIE)?.value);
  if (!id) return undefined;
  const kept = OPEN ? jar.get(KEPT)?.value : undefined;
  if (kept) {
    try {
      const me = restore(getDb(), id, JSON.parse(Buffer.from(kept, "base64url").toString()));
      if (me) addDemoFriends(getDb(), me.id);
      return me;
    } catch {
      // 읽을 수 없는 쿠키는 없는 것으로 한다.
    }
  }
  return getUser(getDb(), id);
}
// 읽은 복지 소식. 다음에 다른 서버가 대답해도 읽은 것으로 보이게 한다.
const READ = `ttobom_demo_read${ROUND}`;
export async function keepRead(id: number) {
  if (OPEN) (await cookies()).set(READ, [id, ...newsRead(getDb(), id)].join("~"), { httpOnly: true, sameSite: "lax", path: "/", secure: true });
}
export const dropRead = async () => { if (OPEN) (await cookies()).delete(READ); };
// 가입하거나 내 설정, 동의를 바꾼 뒤에 부른다. 떠난 회원이면 지운다.
const KEPT = `ttobom_demo_kept${ROUND}`;
export async function keep(id: number) {
  if (!OPEN || id < 1000) return;
  const jar = await cookies();
  const u = getUser(getDb(), id);
  if (!u) { jar.delete(KEPT); jar.delete(COOKIE); jar.delete(READ); return; }
  jar.set(KEPT, Buffer.from(JSON.stringify(snapshot(u))).toString("base64url"), { httpOnly: true, sameSite: "lax", path: "/", secure: true });
}
// 가입한 브라우저의 표시. 시연용 배포에서 인생 이야기를 읽고 고치거나 떠날 때 확인한다. 개발 서버는 이 컴퓨터에서만 열리므로 확인하지 않는다.
const SEAL = `ttobom_demo_seal${ROUND}`;
export const giveSeal = async (id: number) => { if (OPEN && id >= 1000) (await cookies()).set(SEAL, seal(id), { httpOnly: true, sameSite: "lax", path: "/", secure: true }); };
export const ownsBook = async (id: number) => !OPEN || sealed(id, (await cookies()).get(SEAL)?.value);
// 가입하지 않은 손님의 브라우저를 구별하는 표시. 봄이 대화 횟수를 세는 데만 쓴다.
const GUEST = "ttobom_guest";
export async function guestId() {
  const jar = await cookies();
  const old = jar.get(GUEST)?.value;
  if (old && /^[\w-]{36}$/.test(old)) return old;
  const id = randomUUID();
  jar.set(GUEST, id, { httpOnly: true, sameSite: "lax", path: "/", secure: OPEN, maxAge: 60 * 60 * 24 * 30 });
  return id;
}
export async function guard(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof ApiError) return Response.json({ error: e.message }, { status: e.status });
    console.error(e);
    return Response.json({ error: "잠시 문제가 생겼어요. 조금 뒤에 다시 시도해 주세요." }, { status: 500 });
  }
}
