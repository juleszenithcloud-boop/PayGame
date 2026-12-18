import type { Prisma } from "@prisma/client";
import { db } from "../db";
import { env } from "../env";
import { EMAIL_EVENTS, renderEmail, type EmailEvent } from "./templates";
import { errorText, isConfigured, sendWithStoreSmtp } from "./transport";

type Client = Prisma.TransactionClient;

/** Délais avant chaque nouvel essai ; après le dernier, le message passe FAILED. */
export const EMAIL_RETRY_DELAYS_S = [60, 300, 1800, 7200, 43200];
const LEASE_MS = 120_000;

/**
 * Rédige et met en file l'e-mail d'un événement de commande. À appeler DANS la transaction métier :
 * le message n'existe que si l'événement a réellement eu lieu. Sans effet si la boutique n'envoie pas
 * d'e-mails, si l'événement est désactivé ou si le client n'a pas laissé d'adresse.
 * `occurrence` distingue deux envois du même type pour une commande (ex. deux échéances d'abonnement).
 */
export async function emailOrderEvent(client: Client, event: EmailEvent, orderId: string, extra: { packageName?: string; occurrence?: string } = {}): Promise<void> {
  const order = await client.order.findUnique({ where: { id: orderId }, include: { store: true, player: true, recipient: true, items: true } });
  const store = order?.store;
  if (!order || !store?.emailEnabled || !order.customerEmail || !isConfigured(store) || !store.emailEvents.includes(event)) return;
  const giftFor = order.recipient && order.recipient.username !== order.player.username ? order.recipient.username : undefined;
  const mail = renderEmail(event, {
    store,
    appUrl: env().APP_URL,
    packageName: extra.packageName,
    order: { id: order.id, items: order.items, totalCents: order.totalCents, currency: order.currency, buyer: order.player.username, giftFor },
  });
  await client.emailMessage.createMany({
    data: [{ storeId: store.id, orderId: order.id, event, toEmail: order.customerEmail, ...mail, dedupeKey: `${event}:${order.id}${extra.occurrence ? `:${extra.occurrence}` : ""}` }],
    skipDuplicates: true,
  });
}

/** Envoie les messages dus. Un bail court évite qu'une autre instance envoie le même message. */
export async function processEmailQueue(limit = 20, now = new Date()): Promise<{ sent: number; failed: number }> {
  const due = await db.emailMessage.findMany({
    where: { status: "PENDING", nextAttemptAt: { lte: now } },
    orderBy: { nextAttemptAt: "asc" },
    take: limit,
    include: { store: true },
  });
  let sent = 0;
  let failed = 0;
  for (const m of due) {
    const claimed = await db.emailMessage.updateMany({
      where: { id: m.id, status: "PENDING", nextAttemptAt: { lte: now } },
      data: { nextAttemptAt: new Date(now.getTime() + LEASE_MS) },
    });
    if (!claimed.count) continue;
    try {
      await sendWithStoreSmtp(m.store, { to: m.toEmail, subject: m.subject, text: m.text, html: m.html });
      await db.emailMessage.update({ where: { id: m.id }, data: { status: "SENT", sentAt: new Date(), attempts: m.attempts + 1, lastError: null } });
      sent++;
    } catch (err) {
      const attempts = m.attempts + 1;
      const delay = EMAIL_RETRY_DELAYS_S[attempts - 1];
      await db.emailMessage.update({
        where: { id: m.id },
        data: { attempts, lastError: errorText(err), ...(delay ? { nextAttemptAt: new Date(now.getTime() + delay * 1000) } : { status: "FAILED" }) },
      });
      failed++;
    }
  }
  return { sent, failed };
}

export { EMAIL_EVENTS };
