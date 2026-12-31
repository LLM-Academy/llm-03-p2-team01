import type { NextRequest } from "next/server";
import { ApiError } from "@/lib/api";
import { getDb } from "@/lib/db";
import { currentUser, guard } from "@/lib/http";
import { real } from "@/lib/real";
import { transact } from "@/lib/state";
import { person } from "@/lib/people";

export const GET = (_: NextRequest, ctx: { params: Promise<{ id: string }> }) => guard(async () => {
  const { id } = await ctx.params;
  if (!/^\d{1,15}$/.test(id)) throw new ApiError(404, "지금은 볼 수 없는 회원이에요.");
  const get = async () => Response.json(person(getDb(), await currentUser(), Number(id)));
  return real() ? transact(get) : get();
});
