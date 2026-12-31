import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import type { NextRequest } from "next/server";
import { addId, addSnap, ApiError, outward, readableMedia, setPhoto } from "./api";
import { getDb, insert, MEDIA_DIR } from "./db";
import { once, real, work } from "./real";
import { getFile, putFile } from "./state";
import { currentUser, OPEN } from "./http";
import { MAX_BYTES, MAX_MS } from "./options";

// 저장하는 곳은 서버마다 다르다. 실제 사용자의 것은 Supabase에, 데모의 것은 폴더에 둔다. 다시 하게 돼도 한 번만 둔다.
const put = (buf: Buffer) => once("file", async () => {
  const file = randomUUID();
  if (real()) await putFile(file, buf); else await fs.writeFile(path.join(MEDIA_DIR, file), buf);
  return file;
});

// 음성과 사진 파일. 배포했을 때 글과 파일이 같은 서버에 있도록 주소 하나(app/api/[...path])에서 함께 부른다.
// 브라우저가 알려 준 형식 대신 파일의 첫 바이트로 형식을 정한다.
function sniff(b: Buffer) {
  if (b.readUInt32BE(0) === 0x1a45dfa3) return "audio/webm";
  if (b.toString("latin1", 4, 8) === "ftyp") return "audio/mp4";
  if (b.toString("latin1", 0, 4) === "OggS") return "audio/ogg";
  return null;
}

export async function saveVoice(req: NextRequest) {
  const me = await currentUser();
  if (!me) throw new ApiError(401, "먼저 회원을 골라 주세요.");
  outward(me);
  const purpose = req.nextUrl.searchParams.get("purpose") ?? "";
  const ms = Number(req.nextUrl.searchParams.get("ms"));
  if (!Object.hasOwn(MAX_MS, purpose) || !(ms > 0) || ms > MAX_MS[purpose] + 1000) throw new ApiError(422, "녹음 길이를 확인하고 다시 녹음해 주세요.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const c of (req.body ?? []) as AsyncIterable<Uint8Array>) {
    size += c.length;
    if (size > MAX_BYTES) throw new ApiError(422, "녹음 파일이 너무 커요. 조금 짧게 녹음해 주세요.");
    chunks.push(c);
  }
  const buf = Buffer.concat(chunks);
  const mime = buf.length > 100 ? sniff(buf) : null;
  if (!mime) throw new ApiError(422, "녹음을 읽지 못했어요. 다시 녹음해 주세요.");
  const file = await put(buf);
  return Response.json({ id: insert(getDb(), "media", { user_id: me.id, file, mime, ms: Math.round(ms), purpose, created_at: Date.now() }) });
}

const PHOTO_MAX = 2 * 1024 * 1024;

// 화면에서 작게 줄여 다시 만든 JPEG만 받는다. 찍은 곳과 시각(Exif)이 남은 파일은 받지 않는다.
export async function savePhoto(req: NextRequest) {
  const me = await currentUser();
  if (!me) throw new ApiError(401, "먼저 회원을 골라 주세요.");
  if (me.role !== "member") throw new ApiError(403, "회원 계정으로 이용해 주세요.");
  const what = req.nextUrl.searchParams.get("for");
  // 누구나 운영자 화면을 볼 수 있는 배포에서는 신분증을 받지 않는다.
  if (what === "id" && OPEN) throw new ApiError(403, "누구나 보는 시연용이라 실제 신분증은 받지 않아요.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const c of (req.body ?? []) as AsyncIterable<Uint8Array>) {
    size += c.length;
    if (size > PHOTO_MAX) throw new ApiError(422, "사진이 너무 커요. 다른 사진을 골라 주세요.");
    chunks.push(c);
  }
  const buf = Buffer.concat(chunks);
  if (buf.length < 100 || buf.readUIntBE(0, 3) !== 0xffd8ff || buf.includes("Exif\0\0")) throw new ApiError(422, "사진을 읽지 못했어요. 다른 사진을 골라 주세요.");
  const file = await put(buf);
  try {
    // for=story: 취미 이야기방에 올릴 사진. for=id: 뒷자리를 지운 신분증. 없으면 내 얼굴 사진이다.
    return Response.json((what === "id" ? addId : what === "story" ? addSnap : setPhoto)(getDb(), me, file));
  } catch (e) {
    if (real()) work.getStore()?.drops.push(file); else await fs.rm(path.join(MEDIA_DIR, file), { force: true });
    throw e;
  }
}

// Safari는 음성을 나눠서(Range) 요청하므로 부분 응답을 지원한다.
export async function sendMedia(req: NextRequest, id: number) {
  const me = await currentUser();
  if (!me) throw new ApiError(401, "먼저 회원을 골라 주세요.");
  const m = readableMedia(getDb(), me, id);
  const buf = real() ? await getFile(m.file) : await fs.readFile(path.join(MEDIA_DIR, m.file));
  const headers: Record<string, string> = { "Content-Type": m.mime, "Accept-Ranges": "bytes", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
  const r = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (!r) return new Response(new Uint8Array(buf), { headers });
  const start = Number(r[1]);
  const end = Math.min(r[2] ? Number(r[2]) : buf.length - 1, buf.length - 1);
  if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${buf.length}` } });
  return new Response(new Uint8Array(buf.subarray(start, end + 1)), { status: 206, headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${buf.length}` } });
}
