import { z } from "zod";
import { EMAIL_EVENTS } from "./templates";

const noBreaks = (max: number) => z.string().trim().max(max).refine((s) => !/[\r\n]/.test(s), "Une seule ligne");

export const emailSettingsSchema = z.object({
  emailEnabled: z.boolean(),
  smtpHost: z.union([z.literal(""), z.string().trim().max(253).regex(/^[A-Za-z0-9.-]+$/, "Nom de serveur invalide")]),
  smtpPort: z.number().int().min(1).max(65535),
  smtpSecure: z.boolean(),
  smtpUser: noBreaks(200),
  /** Vide : le mot de passe enregistré est conservé. */
  smtpPassword: z.string().max(500).optional(),
  clearPassword: z.boolean().optional(),
  emailFromName: noBreaks(80),
  emailFrom: z.union([z.literal(""), z.string().trim().toLowerCase().email().max(200)]),
  emailReplyTo: z.union([z.literal(""), z.string().trim().toLowerCase().email().max(200)]),
  emailFooter: z.string().trim().max(500),
  emailEvents: z.array(z.enum(EMAIL_EVENTS)),
});

export type EmailSettingsInput = z.infer<typeof emailSettingsSchema>;
