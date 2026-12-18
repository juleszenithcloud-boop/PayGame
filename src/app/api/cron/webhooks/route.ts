import { requireCron } from "@/lib/cron-auth";
import { processEmailQueue } from "@/lib/email/queue";
import { processWebhookQueue } from "@/lib/engine/webhooks-out";
import { handleError, json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Utile si la boucle intégrée est désactivée (WEBHOOK_WORKER=off).
export async function POST(req: Request) {
  try {
    requireCron(req);
    return json({ webhooks: await processWebhookQueue(100), emails: await processEmailQueue(100) });
  } catch (err) {
    return handleError(err);
  }
}
