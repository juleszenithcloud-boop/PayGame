import { processEmailQueue } from "./lib/email/queue";
import { processWebhookQueue } from "./lib/engine/webhooks-out";
import { assertSecureEnv } from "./lib/security";

const WORKER_INTERVAL_MS = 10_000;

export function startServer(): void {
  try {
    assertSecureEnv();
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  }

  // Envoi des webhooks sortants et des e-mails. WEBHOOK_WORKER=off pour passer par /api/cron/webhooks.
  if (process.env.WEBHOOK_WORKER === "off") return;
  let running = false;
  setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await processWebhookQueue();
      await processEmailQueue();
    } catch (err) {
      console.error("[webhooks] envoi impossible", err instanceof Error ? err.message.split("\n").at(-1) : err);
    } finally {
      running = false;
    }
  }, WORKER_INTERVAL_MS).unref();
}
