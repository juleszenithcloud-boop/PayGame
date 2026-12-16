import { requireCron } from "@/lib/cron-auth";
import { expireDueSubscriptions } from "@/lib/engine/subscriptions";
import { handleError, json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Appelée par un cron avec `Authorization: Bearer <CRON_SECRET>`. */
export async function POST(req: Request) {
  try {
    requireCron(req);
    return json(await expireDueSubscriptions());
  } catch (err) {
    return handleError(err);
  }
}
