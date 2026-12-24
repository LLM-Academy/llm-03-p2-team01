import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { ApiError, getUser, handle, join, session, tidyInput } from "@/lib/api";
import { getDb, resetDb } from "@/lib/db";
import { tidy } from "@/lib/tidy";
import { weather } from "@/lib/weather";
import { COOKIE, currentUser, DEMO, guard } from "@/lib/http";

async function serve(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  return guard(async () => {
    const db = getDb();
    const { path } = await ctx.params;
    let body: Record<string, unknown> = {};
    if (req.method !== "GET" && req.method !== "DELETE") {
      const j: unknown = await req.json().catch(() => null);
      if (!j || typeof j !== "object" || Array.isArray(j)) throw new ApiError(422, "보낸 내용을 읽지 못했어요.");
      body = j as Record<string, unknown>;
    }
    const enter = async (id: number) => (await cookies()).set(COOKIE, String(id), { httpOnly: true, sameSite: "lax", path: "/" });
    const key = `${req.method} ${path.join("/")}`;
    if (key === "GET session") return Response.json(DEMO ? session(db, await currentUser()) : { me: null, unread: { news: 0, requests: 0 }, users: [] });
    if (["POST demo/enter", "POST demo/reset", "POST members"].includes(key)) {
      if (!DEMO) throw new ApiError(403, "로컬 데모에서만 쓸 수 있어요.");
      if (key === "POST demo/reset") {
        resetDb(db);
        await enter(1);
        return Response.json({ ok: true });
      }
      const id = key === "POST members" ? join(db, body) : getUser(db, Number(body.id) || 0)?.id;
      if (!id) throw new ApiError(404, "없는 회원이에요.");
      await enter(id);
      return Response.json({ id });
    }
    if (key === "GET weather") return Response.json({ weather: await weather() });
    if (key === "POST ai/tidy") return Response.json({ text: await tidy(tidyInput(db, await currentUser(), body)) });
    const out = handle(db, await currentUser(), req.method, path, body);
    return Response.json(out);
  });
}
export { serve as GET, serve as POST, serve as PATCH, serve as DELETE };
