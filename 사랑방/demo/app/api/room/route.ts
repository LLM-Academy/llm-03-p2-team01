import { getDb } from "@/lib/db";
import { currentUser, guard } from "@/lib/http";
import { room } from "@/lib/room";

export const GET = () => guard(async () => Response.json(room(getDb(), await currentUser())));
