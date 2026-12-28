import { ApiError } from "@/lib/api";
import { getDb } from "@/lib/db";
import { best, record } from "@/lib/games";
import { currentUser, guard } from "@/lib/http";

// 게임방의 내 최고 기록. GET은 내 기록을 주고, POST는 이번 판의 점수와 단계를 받아 더 높으면 바꾼다.
type Ctx = { params: Promise<{ game: string }> };
export const GET = (_: Request, ctx: Ctx) => guard(async () => {
  const me = await currentUser();
  return Response.json({ best: best(getDb(), me, (await ctx.params).game), member: me?.status === "active" });
});
export const POST = (req: Request, ctx: Ctx) => guard(async () => {
  const j: unknown = await req.json().catch(() => null);
  if (!j || typeof j !== "object" || Array.isArray(j)) throw new ApiError(422, "보낸 내용을 읽지 못했어요.");
  return Response.json(record(getDb(), await currentUser(), (await ctx.params).game, j as Record<string, unknown>));
});
