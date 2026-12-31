import { getDb } from "@/lib/db";
import { currentUser, guard } from "@/lib/http";
import { real } from "@/lib/real";
import { transact } from "@/lib/state";
import { room } from "@/lib/room";

export const GET = () => guard(() => {
  const get = async () => Response.json(room(getDb(), await currentUser()));
  return real() ? transact(get) : get();
});
