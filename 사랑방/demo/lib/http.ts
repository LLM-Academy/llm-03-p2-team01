import { cookies } from "next/headers";
import { ApiError, getUser } from "./api";
import { getDb } from "./db";

export const COOKIE = "ongi_demo_user";
// 회원을 골라 들어가는 방식은 로컬 개발 서버에서만 켜진다. 배포 빌드에서는 환경변수로도 켤 수 없다.
export const DEMO = process.env.NODE_ENV !== "production";

export async function currentUser() {
  if (!DEMO) return undefined;
  const id = Number((await cookies()).get(COOKIE)?.value);
  return id ? getUser(getDb(), id) : undefined;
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
