import fs from "node:fs/promises";
import path from "node:path";
import type { NextRequest } from "next/server";
import { ApiError, readableMedia } from "@/lib/api";
import { getDb, MEDIA_DIR } from "@/lib/db";
import { currentUser, guard } from "@/lib/http";

// Safari는 음성을 나눠서(Range) 요청하므로 부분 응답을 지원한다.
export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  return guard(async () => {
    const me = await currentUser();
    if (!me) throw new ApiError(401, "먼저 회원을 골라 주세요.");
    const m = readableMedia(getDb(), me, Number((await ctx.params).id) || 0);
    const buf = await fs.readFile(path.join(MEDIA_DIR, m.file));
    const headers: Record<string, string> = { "Content-Type": m.mime, "Accept-Ranges": "bytes", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
    const r = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get("range") ?? "");
    if (!r) return new Response(new Uint8Array(buf), { headers });
    const start = Number(r[1]);
    const end = Math.min(r[2] ? Number(r[2]) : buf.length - 1, buf.length - 1);
    if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${buf.length}` } });
    return new Response(new Uint8Array(buf.subarray(start, end + 1)), { status: 206, headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${buf.length}` } });
  });
}
