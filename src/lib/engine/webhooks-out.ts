import { isPrivateUrl } from "../private-url";
import { createHmac } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { db } from "../db";

export const WEBHOOK_EVENTS = ["order.paid", "order.delivered", "order.refunded", "subscription.expired"] as const;
export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number];

/** Délais avant chaque nouvel essai ; après le dernier, l'envoi passe FAILED. */
export const RETRY_DELAYS_S = [60, 300, 1800, 7200, 43200];
const TIMEOUT_MS = 10_000;
const STALE_MS = 60_000;

type Client = Prisma.TransactionClient;

export function signWebhook(secret: string, body: string, timestamp = Math.floor(Date.now() / 1000)): string {
  return `t=${timestamp},v1=${createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex")}`;
}

/**
 * Met l'événement en file pour chaque endpoint abonné. À appeler DANS la transaction métier :
 * l'envoi n'existe que si l'événement a réellement eu lieu. Idempotent par (endpoint, event, entité).
 */
export async function emit(client: Client, storeId: string, event: WebhookEvent, entityId: string, data: () => Promise<object>): Promise<void> {
  const endpoints = await client.webhookEndpoint.findMany({ where: { storeId, active: true, events: { has: event } } });
  if (!endpoints.length) return;
  const payload = JSON.stringify({ id: `${event}:${entityId}`, type: event, createdAt: new Date().toISOString(), data: await data() });
  await client.webhookDelivery.createMany({
    data: endpoints.map((e) => ({ endpointId: e.id, event, payload, dedupeKey: `${e.id}:${event}:${entityId}` })),
    skipDuplicates: true,
  });
}

/** Événement de commande : pseudos et identifiants de jeu, jamais d'e-mail ni d'IP. */
export async function emitOrderEvent(client: Client, event: WebhookEvent, orderId: string): Promise<void> {
  const order = await client.order.findUnique({
    where: { id: orderId },
    include: { player: true, recipient: true, items: true },
  });
  if (!order) return;
  const who = (p: NonNullable<typeof order.recipient>) => ({ username: p.username, steamId64: p.steamId64, license: p.license, uuid: p.uuid });
  await emit(client, order.storeId, event, order.id, async () => ({
    orderId: order.id,
    status: order.status,
    gateway: order.gateway,
    totalCents: order.totalCents,
    currency: order.currency,
    items: order.items.map((i) => ({ name: i.name, quantity: i.quantity, unitPriceCents: i.unitPriceCents })),
    buyer: who(order.player),
    recipient: who(order.recipient ?? order.player),
  }));
}

async function post(url: string, secret: string, event: string, deliveryId: string, body: string) {
  const started = Date.now();
  try {
    if (process.env.MULTI_STORE === "1" && (await isPrivateUrl(url))) throw new Error("Adresse interne refusée");
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-paygame-event": event,
        "x-paygame-delivery": deliveryId,
        "x-paygame-signature": signWebhook(secret, body),
      },
      body,
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    await res.body?.cancel();
    const ok = res.status >= 200 && res.status < 300;
    return { ok, httpStatus: res.status, error: ok ? null : `HTTP ${res.status}`, durationMs: Date.now() - started };
  } catch (err) {
    const error = err instanceof Error ? (err.cause instanceof Error ? err.cause.message : err.message) : String(err);
    return { ok: false, httpStatus: null, error: error.slice(0, 500), durationMs: Date.now() - started };
  }
}

/** Envoie les webhooks dus. Sûr en concurrence : chaque envoi est verrouillé avant d'être traité. */
export async function processWebhookQueue(limit = 20, storeId?: string): Promise<{ sent: number; failed: number }> {
  const now = new Date();
  const due = await db.webhookDelivery.findMany({
    where: {
      endpoint: { active: true, ...(storeId ? { storeId } : {}) },
      OR: [
        { status: "PENDING", nextAttemptAt: { lte: now } },
        { status: "SENDING", lockedAt: { lt: new Date(now.getTime() - STALE_MS) } },
      ],
    },
    include: { endpoint: true },
    orderBy: { nextAttemptAt: "asc" },
    take: limit,
  });

  const result = { sent: 0, failed: 0 };
  await Promise.all(
    due.map(async (d) => {
      const won = await db.webhookDelivery.updateMany({
        where: { id: d.id, status: d.status, attempts: d.attempts },
        data: { status: "SENDING", lockedAt: now, attempts: { increment: 1 } },
      });
      if (won.count === 0) return;

      const r = await post(d.endpoint.url, d.endpoint.secret, d.event, d.id, d.payload);
      await db.webhookAttempt.create({ data: { deliveryId: d.id, httpStatus: r.httpStatus, error: r.error, durationMs: r.durationMs } });
      const delay = RETRY_DELAYS_S[d.attempts];
      await db.webhookDelivery.update({
        where: { id: d.id },
        data: r.ok
          ? { status: "DELIVERED", deliveredAt: new Date(), lockedAt: null }
          : delay === undefined
            ? { status: "FAILED", lockedAt: null }
            : { status: "PENDING", lockedAt: null, nextAttemptAt: new Date(Date.now() + delay * 1000) },
      });
      if (r.ok) result.sent++;
      else result.failed++;
    }),
  );
  return result;
}
