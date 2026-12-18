import { z } from "zod";
import { admin, requireStore } from "@/lib/admin-api";
import { ApiError, json, readJson } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { env } from "@/lib/env";
import { renderEmail, sampleContext } from "@/lib/email/templates";
import { errorText, isConfigured, sendWithStoreSmtp } from "@/lib/email/transport";

export const runtime = "nodejs";

/** Envoie un exemple de confirmation de commande avec les réglages enregistrés. */
export const POST = admin(async (req) => {
  rateLimit(req, "email-test", 5);
  const store = await requireStore();
  const { to } = z.object({ to: z.string().trim().email().max(200) }).parse(await readJson(req));
  if (!isConfigured(store)) throw new ApiError(422, "Enregistrez d'abord le serveur SMTP et l'adresse d'expédition", "email_incomplete");
  const mail = renderEmail("order.paid", sampleContext(store, env().APP_URL));
  try {
    await sendWithStoreSmtp(store, { to, ...mail, subject: `[Test] ${mail.subject}` });
  } catch (err) {
    throw new ApiError(502, `Envoi impossible : ${errorText(err)}`, "smtp_error");
  }
  return json({ ok: true });
});
