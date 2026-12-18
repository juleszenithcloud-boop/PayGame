import nodemailer from "nodemailer";
import type { Store } from "@prisma/client";
import { isPrivateUrl } from "../private-url";
import { decryptSecret } from "./crypto";

export type EmailSettings = Pick<
  Store,
  "emailEnabled" | "smtpHost" | "smtpPort" | "smtpSecure" | "smtpUser" | "smtpPasswordEnc" | "emailFromName" | "emailFrom" | "emailReplyTo"
>;

/** Réglages complets : serveur et adresse d'expédition renseignés. */
export const isConfigured = (s: EmailSettings) => !!s.smtpHost && !!s.emailFrom;

export interface Outgoing {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** Envoie un message avec le SMTP de la boutique. Lève une erreur lisible en cas d'échec. */
export async function sendWithStoreSmtp(s: EmailSettings, message: Outgoing): Promise<void> {
  if (process.env.MULTI_STORE === "1" && (await isPrivateUrl(`http://${s.smtpHost}`))) throw new Error("Serveur SMTP non autorisé");
  const password = s.smtpPasswordEnc ? decryptSecret(s.smtpPasswordEnc) : "";
  if (password === null) throw new Error("Mot de passe SMTP illisible : ressaisissez-le dans les réglages.");

  const transport = nodemailer.createTransport({
    host: s.smtpHost,
    port: s.smtpPort,
    secure: s.smtpSecure,
    auth: s.smtpUser ? { user: s.smtpUser, pass: password } : undefined,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  try {
    await transport.sendMail({
      from: s.emailFromName ? { name: s.emailFromName, address: s.emailFrom } : s.emailFrom,
      replyTo: s.emailReplyTo || undefined,
      ...message,
    });
  } finally {
    transport.close();
  }
}

/** Message d'erreur court, sans détail interne. */
export const errorText = (err: unknown) => (err instanceof Error ? err.message : String(err)).split("\n")[0]!.slice(0, 200);
