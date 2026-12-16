import { requireCron } from "@/lib/cron-auth";
import { processWebhookQueue } from "@/lib/engine/webhooks-out";
import { handleError, json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Utile si la boucle intégrée est désactivée (WEBHOOK_WORKER=off).
export async function POST(req: Request) {
  try {
    requireCron(req);
    return json(await processWebhookQueue(100));
  } catch (err) {
    return handleError(err);
  }
}
