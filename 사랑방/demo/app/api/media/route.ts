import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import type { NextRequest } from "next/server";
import { ApiError } from "@/lib/api";
import { getDb, insert, MEDIA_DIR } from "@/lib/db";
import { currentUser, guard } from "@/lib/http";
import { MAX_BYTES, MAX_MS } from "@/lib/options";

// 브라우저가 알려 준 형식 대신 파일의 첫 바이트로 형식을 정한다.
function sniff(b: Buffer) {
  if (b.readUInt32BE(0) === 0x1a45dfa3) return "audio/webm";
  if (b.toString("latin1", 4, 8) === "ftyp") return "audio/mp4";
  if (b.toString("latin1", 0, 4) === "OggS") return "audio/ogg";
  return null;
}

export async function POST(req: NextRequest) {
  return guard(async () => {
    const me = await currentUser();
    if (!me) throw new ApiError(401, "먼저 회원을 골라 주세요.");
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
    const file = randomUUID();
    await fs.writeFile(path.join(MEDIA_DIR, file), buf);
    return Response.json({ id: insert(getDb(), "media", { user_id: me.id, file, mime, ms: Math.round(ms), purpose, created_at: Date.now() }) });
  });
}
