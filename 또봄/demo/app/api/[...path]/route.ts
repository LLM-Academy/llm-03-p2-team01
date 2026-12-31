import { cookies } from "next/headers";
import { after, type NextRequest } from "next/server";
import { ApiError, bookInput, bookLeft, getUser, handle, join, session, sortInput, talked, talkInput, tidyInput, voiceInput } from "@/lib/api";
import { draft } from "@/lib/book";
import { chat } from "@/lib/buddy";
import { DEMO_USERS, getDb, resetDb } from "@/lib/db";
import { dropMember, saveEdited, saveJoined } from "@/lib/members";
import { savePhoto, saveVoice, sendMedia } from "@/lib/files";
import { sort } from "@/lib/sort";
import { tidy } from "@/lib/tidy";
import { cloudVoice } from "@/lib/voice";
import { refreshWelfare } from "@/lib/welfare";
import { COOKIE, currentUser, DEMO, guard, guestId, keep, OPEN } from "@/lib/http";

async function serve(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  return guard(async () => {
    const db = getDb();
    const { path } = await ctx.params;
    const at = path.join("/");
    if (req.method === "POST" && at === "media") return saveVoice(req);
    if (req.method === "POST" && at === "photo") return savePhoto(req);
    if (req.method === "GET" && /^media\/\d+$/.test(at)) return sendMedia(req, Number(path[1]));
    let body: Record<string, unknown> = {};
    if (req.method !== "GET" && req.method !== "DELETE") {
      const j: unknown = await req.json().catch(() => null);
      if (!j || typeof j !== "object" || Array.isArray(j)) throw new ApiError(422, "보낸 내용을 읽지 못했어요.");
      body = j as Record<string, unknown>;
    }
    const enter = async (id: number) => (await cookies()).set(COOKIE, String(id), { httpOnly: true, sameSite: "lax", path: "/", secure: OPEN });
    const key = `${req.method} ${at}`;
    if (key === "GET session") after(() => refreshWelfare()); // 대답을 보낸 뒤에 받는다
    if (key === "GET session") return Response.json(DEMO ? { ...session(db, await currentUser()), open: OPEN } : { open: false, idOff: false, me: null, unread: { news: 0, letters: 0, requests: 0 }, users: [] });
    if (["POST demo/enter", "POST demo/reset", "POST members"].includes(key)) {
      if (!DEMO) throw new ApiError(403, "시연용 데모에서만 쓸 수 있어요.");
      if (key === "POST demo/reset") {
        resetDb(db);
        await enter(1);
        return Response.json({ ok: true });
      }
      const id = key === "POST members" ? join(db, body) : DEMO_USERS.includes(Number(body.id)) ? getUser(db, Number(body.id))?.id : 0;
      if (!id) throw new ApiError(404, "없는 회원이에요.");
      if (key === "POST members") await saveJoined(db, id, String(body.nick).trim());
      await enter(id);
      await keep(id);
      return Response.json({ id, nick: getUser(db, id)?.nick });
    }
    if (key === "POST ai/sort") {
      if (!DEMO) throw new ApiError(403, "시연용 데모에서만 쓸 수 있어요.");
      const { kind, said, known } = sortInput(db, body);
      return Response.json(await sort(kind, said, known));
    }
    if (key === "POST ai/buddy") {
      const me = await currentUser();
      const answer = await chat(talkInput(db, me, body, me ? undefined : await guestId()), me && bookLeft(db, me));
      if (me && answer.text) talked(db, me);
      return Response.json(answer);
    }
    if (key === "POST ai/voice") {
      if (!DEMO) throw new ApiError(403, "시연용 데모에서만 쓸 수 있어요.");
      const { text, slow } = voiceInput(String((await currentUser())?.id ?? (await guestId())), body);
      const sound = await cloudVoice(text, slow, req.signal);
      if (!sound) return new Response(null, { status: 204 }); // 화면이 기기 음성으로 읽는다
      return new Response(sound, { headers: { "Content-Type": "application/octet-stream", "Cache-Control": "no-store" } });
    }
    if (key === "POST ai/book") return Response.json({ draft: await draft(bookInput(db, await currentUser(), body)) });
    if (key === "POST ai/tidy") return Response.json({ text: await tidy(tidyInput(db, await currentUser(), body), body.letter === true) });
    const me = await currentUser();
    if (me && key === "DELETE me") await dropMember(me.id);
    const out = handle(db, me, req.method, path, body);
    if (me && key === "PATCH me") await saveEdited(db, me.id, me.nick);
    if (me && path[0] === "me") await keep(me.id);
    return Response.json(out);
  });
}
export { serve as GET, serve as POST, serve as PATCH, serve as DELETE };
