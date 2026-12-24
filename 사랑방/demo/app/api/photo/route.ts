import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import type { NextRequest } from "next/server";
import { ApiError, setPhoto } from "@/lib/api";
import { getDb, MEDIA_DIR } from "@/lib/db";
import { currentUser, guard } from "@/lib/http";

const MAX = 2 * 1024 * 1024;

// 화면에서 작게 줄여 다시 만든 JPEG만 받는다. 찍은 곳과 시각(Exif)이 남은 파일은 받지 않는다.
export async function POST(req: NextRequest) {
  return guard(async () => {
    const me = await currentUser();
    if (!me) throw new ApiError(401, "먼저 회원을 골라 주세요.");
    if (me.role !== "member") throw new ApiError(403, "회원 계정으로 이용해 주세요.");
    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const c of (req.body ?? []) as AsyncIterable<Uint8Array>) {
      size += c.length;
      if (size > MAX) throw new ApiError(422, "사진이 너무 커요. 다른 사진을 골라 주세요.");
      chunks.push(c);
    }
    const buf = Buffer.concat(chunks);
    if (buf.length < 100 || buf.readUIntBE(0, 3) !== 0xffd8ff || buf.includes("Exif\0\0")) throw new ApiError(422, "사진을 읽지 못했어요. 다른 사진을 골라 주세요.");
    const file = randomUUID();
    await fs.writeFile(path.join(MEDIA_DIR, file), buf);
    return Response.json(setPhoto(getDb(), me, file));
  });
}
