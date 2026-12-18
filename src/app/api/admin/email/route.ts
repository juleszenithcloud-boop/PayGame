import { admin, requireStore } from "@/lib/admin-api";
import { db } from "@/lib/db";
import { ApiError, json, readJson } from "@/lib/http";
import { isPrivateUrl } from "@/lib/private-url";
import { encryptSecret } from "@/lib/email/crypto";
import { emailSettingsSchema } from "@/lib/email/settings";

export const runtime = "nodejs";

export const PATCH = admin(async (req) => {
  const store = await requireStore();
  const { smtpPassword, clearPassword, ...data } = emailSettingsSchema.parse(await readJson(req));
  if (data.emailEnabled && (!data.smtpHost || !data.emailFrom)) {
    throw new ApiError(422, "Renseignez le serveur SMTP et l'adresse d'expédition avant d'activer les e-mails", "email_incomplete");
  }
  if (data.smtpHost && process.env.MULTI_STORE === "1" && (await isPrivateUrl(`http://${data.smtpHost}`))) {
    throw new ApiError(422, "Ce serveur SMTP n'est pas autorisé", "smtp_host_blocked");
  }
  await db.store.update({
    where: { id: store.id },
    data: { ...data, ...(clearPassword ? { smtpPasswordEnc: "" } : smtpPassword ? { smtpPasswordEnc: encryptSecret(smtpPassword) } : {}) },
  });
  return json({ ok: true });
});
