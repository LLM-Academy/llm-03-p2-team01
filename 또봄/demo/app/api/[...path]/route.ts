import { cookies } from "next/headers";
import { after, NextRequest } from "next/server";
import { ApiError, bookInput, keepBook, bookLeft, getUser, handle, join, joinInvited, session, sortInput, talked, talkInput, tidyInput, voiceInput } from "@/lib/api";
import { draft } from "@/lib/book";
import { inviteOf, seen } from "@/lib/invites";
import { dropBook, pullBook, pushBook, setStore } from "@/lib/book-store";
import { chat } from "@/lib/buddy";
import { bookTo } from "@/lib/care";
import { DEMO_USERS, getDb, resetDb, run } from "@/lib/db";
import { dropMember, saveEdited, saveJoined } from "@/lib/members";
import { MAX_BYTES } from "@/lib/options";
import { once, real } from "@/lib/real";
import { transact } from "@/lib/state";
import { savePhoto, saveVoice, sendMedia } from "@/lib/files";
import { sort } from "@/lib/sort";
import { tidy } from "@/lib/tidy";
import { cloudVoice } from "@/lib/voice";
import { refreshWelfare } from "@/lib/welfare";
import { COOKIE, currentUser, DEMO, dropRead, givePass, giveSeal, guard, guestId, invited, keep, keepRead, OPEN, ownsBook } from "@/lib/http";

const mineOnly = async (id: number) => { if (!(await ownsBook(id))) throw new ApiError(403, "본인인지 확인하지 못했어요. 가입하신 기기와 브라우저에서 열어 주세요."); };
type Params = { params: Promise<{ path: string[] }> };
// 실제 사용자의 자료는 요청마다 꺼내 쓰고 다시 넣는다. 다른 요청과 겹치면 처음부터 다시 하므로 보낸 내용을 그때마다 새로 읽는다.
const serve = (req: NextRequest, ctx: Params) => (!real() ? answer(req, ctx) : guard(async () => {
  if (Number(req.headers.get("content-length")) > MAX_BYTES) throw new ApiError(422, "파일이 너무 커요. 조금 줄여서 다시 해 주세요.");
  const body = req.method === "GET" || req.method === "DELETE" ? undefined : await req.arrayBuffer();
  return transact(() => answer(new NextRequest(req.url, { method: req.method, headers: req.headers, body, signal: req.signal }), ctx));
}));
async function answer(req: NextRequest, ctx: Params) {
  return guard(async () => {
    const db = getDb();
    const { path } = await ctx.params;
    const at = path.join("/");
    const v = await invited();
    if (real() && !v && !["GET session", "POST in"].includes(`${req.method} ${at}`)) throw new ApiError(401, "받으신 초대 링크를 눌러 들어와 주세요.");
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
    // 링크로 들어온다. agree를 보내면 정보를 보관하는 데 동의한 것으로 적는다.
    if (key === "POST in") {
      const mine = real() ? inviteOf(db, body.token) : undefined;
      if (!mine) throw new ApiError(404, "쓸 수 없는 링크예요. 보내 주신 분께 새 링크를 받아 주세요.");
      if (body.agree === true && !mine.agreed_at) run(db, "UPDATE invites SET agreed_at=? WHERE id=?", Date.now(), mine.id);
      seen(db, mine);
      await givePass(String(body.token));
      const ready = mine.role === "admin" || !!(mine.user_id && getUser(db, mine.user_id));
      return Response.json({ ready, agreed: !!mine.agreed_at || body.agree === true, admin: mine.role === "admin" });
    }
    if (key === "GET session" && real()) return Response.json({ ...session(db, await currentUser()), open: false, real: true, invited: !!v, agreed: !!v?.agreed_at });
    if (key === "GET session") return Response.json(DEMO ? { ...session(db, await currentUser()), open: OPEN } : { open: false, idOff: false, storing: false, me: null, unread: { news: 0, letters: 0, requests: 0 }, users: [] });
    if (real() && key === "POST members") {
      const id = joinInvited(db, v!, body);
      return Response.json({ id, nick: getUser(db, id)?.nick });
    }
    if (["POST demo/enter", "POST demo/reset", "POST members"].includes(key)) {
      if (!DEMO) throw new ApiError(403, "시연용 데모에서만 쓸 수 있어요.");
      if (key === "POST demo/reset") {
        resetDb(db);
        await dropRead();
        await enter(1);
        return Response.json({ ok: true });
      }
      const id = key === "POST members" ? join(db, body) : DEMO_USERS.includes(Number(body.id)) ? getUser(db, Number(body.id))?.id : 0;
      if (!id) throw new ApiError(404, "없는 회원이에요.");
      if (key === "POST members") { await saveJoined(db, id, String(body.nick).trim()); await giveSeal(id); }
      await enter(id);
      await keep(id);
      return Response.json({ id, nick: getUser(db, id)?.nick });
    }
    if (key === "POST ai/sort") {
      if (!DEMO && !v) throw new ApiError(403, "시연용 데모에서만 쓸 수 있어요.");
      const { kind, said, known } = sortInput(db, body);
      return Response.json(await once("sort", () => sort(kind, said, known)));
    }
    if (key === "POST ai/buddy") {
      const me = await currentUser();
      // 불러오지 못해도 대화는 이어 간다
      if (me && await ownsBook(me.id)) await pullBook(db, me.id).catch(() => {});
      const [lines, left] = [talkInput(db, me, body, me ? undefined : await guestId()), me && bookLeft(db, me)];
      const answer = await once("chat", () => chat(lines, left));
      if (me && answer.text) talked(db, me);
      return Response.json(answer);
    }
    if (key === "POST ai/voice") {
      if (!DEMO && !v) throw new ApiError(403, "시연용 데모에서만 쓸 수 있어요.");
      const { text, slow } = voiceInput(String((await currentUser())?.id ?? (await guestId())), body);
      const sound = await once("voice", () => cloudVoice(text, slow, req.signal));
      if (!sound) return new Response(null, { status: 204 }); // 화면이 기기 음성으로 읽는다
      return new Response(sound, { headers: { "Content-Type": "application/octet-stream", "Cache-Control": "no-store" } });
    }
    if (key === "POST ai/book") {
      const me = await currentUser();
      if (me) { await mineOnly(me.id); await pullBook(db, me.id); }
      const input = bookInput(db, me, body);
      const text = await once("draft", () => draft(input));
      await pullBook(db, me!.id); // 정리하는 사이에 다른 서버에서 지우거나 고치셨을 수 있다
      return Response.json({ kept: keepBook(db, me!.id, input.old, text) && await pushBook(db, me!.id), to: bookTo(db, me!.id) });
    }
    if (key === "POST ai/tidy") {
      const input = tidyInput(db, await currentUser(), body);
      return Response.json({ text: await once("tidy", () => tidy(input, body.letter === true)) });
    }
    const me = await currentUser();
    if (me && key === "DELETE me") { await mineOnly(me.id); await dropMember(me.id); }
    if (me && path[0] === "care") {
      await mineOnly(me.id); // 자녀에게 보낼 인생 이야기가 함께 나온다
      await pullBook(db, me.id).catch(() => {}); // 불러오지 못해도 안부 알림은 쓰실 수 있게 한다
    }
    if (me && at === "book") {
      await mineOnly(me.id);
      if (key === "DELETE book") await dropBook(me.id); else await pullBook(db, me.id);
    }
    // 번호만 아는 다른 브라우저가 바깥에 둔 정보를 고치거나 지우지 못하게 한다
    if (me && (key === "POST me/store" || (key === "PATCH me" && me.store_at))) await mineOnly(me.id);
    if (me && key === "POST me/store") {
      if (typeof body.on !== "boolean") throw new ApiError(422, "보관할지 다시 골라 주세요.");
      await setStore(db, me.id, body.on);
      await keep(me.id);
      return Response.json({ ok: true });
    }
    const out = handle(db, me, req.method, path, body);
    if (me && key === "PATCH book" && !(await pushBook(db, me.id))) throw new ApiError(503, "지금은 바꾸지 못했어요. 잠시 뒤 다시 눌러 주세요.");
    if (me && key === "PATCH me") await saveEdited(db, me.id, me.nick);
    if (me && path[0] === "me") await keep(me.id);
    if (me && key === "POST welfare/read") await keepRead(me.id);
    return Response.json(out);
  });
}
export { serve as GET, serve as POST, serve as PATCH, serve as DELETE };
