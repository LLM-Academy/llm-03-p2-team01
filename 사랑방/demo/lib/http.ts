import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { ApiError, getUser } from "./api";
import { getDb } from "./db";

export const COOKIE = "sarangbang_demo_user";
// 로그인 없이 회원을 골라 들어가는 방식은 개발 서버와, 시연용으로 일부러 켠 배포(OPEN_DEMO=1)에서만 작동한다.
// 실제 회원을 받는 서비스에서는 절대 켜지 않는다. 누구나 박금자, 정호, 운영자 화면을 쓸 수 있다.
export const OPEN = process.env.NODE_ENV === "production" && process.env.OPEN_DEMO === "1";
export const DEMO = process.env.NODE_ENV !== "production" || OPEN;

export async function currentUser() {
  if (!DEMO) return undefined;
  const id = Number((await cookies()).get(COOKIE)?.value);
  return id ? getUser(getDb(), id) : undefined;
}
// 가입하지 않은 손님의 브라우저를 구별하는 표시. 방이 대화 횟수를 세는 데만 쓴다.
const GUEST = "sarangbang_guest";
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
