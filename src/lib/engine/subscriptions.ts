import type { Player, Prisma, Subscription, SubscriptionStatus } from "@prisma/client";
import { db } from "../db";
import { env } from "../env";
import { enqueueCommands, refreshOrderStatus, type Tx } from "./delivery";
import { emailOrderEvent } from "../email/queue";
import { emit } from "./webhooks-out";

type SubscriptionWithPlayer = Subscription & { player: Player };

async function orderContext(tx: Tx, sub: Subscription) {
  if (!sub.orderId) return null;
  const item = await tx.orderItem.findFirst({ where: { orderId: sub.orderId, packageId: sub.packageId } });
  const order = await tx.order.findUnique({ where: { id: sub.orderId }, select: { storeId: true } });
  return item && order ? { orderId: sub.orderId, item, storeId: order.storeId } : null;
}

/**
 * Passe l'abonnement à EXPIRED et met en file les commandes EXPIRATION.
 * La transition est conditionnelle (`where`) : deux appels concurrents ou rejoués n'ont qu'un effet.
 * Retourne le nombre de jobs de révocation créés, ou null si rien n'a été fait.
 */
async function revoke(
  tx: Tx,
  sub: SubscriptionWithPlayer,
  from: SubscriptionStatus[],
  guard: Prisma.SubscriptionWhereInput,
  now: Date,
): Promise<number | null> {
  const claimed = await tx.subscription.updateMany({
    where: { id: sub.id, status: { in: from }, ...guard },
    data: { status: "EXPIRED" },
  });
  if (claimed.count === 0) return null;

  const storeId = sub.player.storeId;
  await emit(tx, storeId, "subscription.expired", `${sub.id}:${sub.currentPeriodEnd.getTime()}`, async () => ({
    subscriptionId: sub.id,
    orderId: sub.orderId,
    packageId: sub.packageId,
    expiresAt: sub.expiresAt,
    player: { username: sub.player.username, steamId64: sub.player.steamId64, license: sub.player.license, uuid: sub.player.uuid },
  }));

  if (sub.orderId) await emailOrderEvent(tx, "subscription.expired", sub.orderId, { occurrence: `${sub.id}:${sub.currentPeriodEnd.getTime()}` });

  // Un autre abonnement encore valide pour le même joueur et pack : on ne retire pas l'avantage.
  const covered = await tx.subscription.count({
    where: {
      id: { not: sub.id },
      playerId: sub.playerId,
      packageId: sub.packageId,
      status: { in: ["ACTIVE", "PAST_DUE"] },
      expiresAt: { gt: now },
    },
  });
  if (covered > 0) return 0;

  const ctx = await orderContext(tx, sub);
  if (!ctx) return 0;

  // Une livraison d'achat encore en attente redonnerait le grade après la révocation.
  await tx.deliveryJob.updateMany({
    where: { orderItemId: ctx.item.id, trigger: "PURCHASE", status: { in: ["QUEUED", "IN_PROGRESS"] } },
    data: { status: "FAILED", executionLog: "Annulé : abonnement expiré", lockedAt: null },
  });
  await refreshOrderStatus(ctx.orderId, tx);

  return enqueueCommands(tx, {
    orderId: ctx.orderId,
    orderItemId: ctx.item.id,
    packageId: sub.packageId,
    storeId: ctx.storeId,
    trigger: "EXPIRATION",
    player: sub.player,
    units: 1,
    // La période fait partie de la clé : après une réactivation, la révocation suivante reste possible.
    keyScope: `expire:${sub.id}:${sub.currentPeriodEnd.getTime()}`,
  });
}

/** Fin d'abonnement signalée par la passerelle (webhook) : révocation immédiate. */
export async function expireSubscription(tx: Tx, subscriptionRef: string): Promise<void> {
  const sub = await tx.subscription.findUnique({
    where: { gatewaySubscriptionId: subscriptionRef },
    include: { player: true },
  });
  if (!sub) return;
  await revoke(tx, sub, ["ACTIVE", "PAST_DUE", "CANCELED"], {}, new Date());
}

/** Renouvellement payé. Si l'abonnement avait déjà été révoqué par le cron, l'avantage est rendu. */
export async function renewSubscription(tx: Tx, subscriptionRef: string, periodEnd: Date): Promise<void> {
  const sub = await tx.subscription.findUnique({
    where: { gatewaySubscriptionId: subscriptionRef },
    include: { player: true },
  });
  // CANCELED = remboursé : jamais réactivé. Une période déjà passée (event en retard) est ignorée.
  if (!sub || sub.status === "CANCELED" || periodEnd <= new Date() || periodEnd <= sub.currentPeriodEnd) return;

  await tx.subscription.update({
    where: { id: sub.id },
    data: { status: "ACTIVE", currentPeriodStart: new Date(), currentPeriodEnd: periodEnd, expiresAt: periodEnd },
  });
  if (sub.status !== "EXPIRED") return;

  const ctx = await orderContext(tx, sub);
  if (!ctx) return;
  // Une révocation pas encore exécutée devient sans objet.
  await tx.deliveryJob.updateMany({
    where: { orderItemId: ctx.item.id, trigger: "EXPIRATION", status: { in: ["QUEUED", "IN_PROGRESS"] } },
    data: { status: "FAILED", executionLog: "Annulé : abonnement renouvelé", lockedAt: null },
  });
  await enqueueCommands(tx, {
    orderId: ctx.orderId,
    orderItemId: ctx.item.id,
    packageId: sub.packageId,
    storeId: ctx.storeId,
    trigger: "PURCHASE",
    player: sub.player,
    units: 1,
    keyScope: `regrant:${sub.id}:${periodEnd.getTime()}`,
  });
}

export interface ExpirationReport {
  expired: number;
  jobsCreated: number;
  failed: number;
  /** true s'il reste peut-être des abonnements à traiter (lot plein). */
  more: boolean;
}

/**
 * À appeler périodiquement (cron) : révoque les abonnements échus depuis plus que le délai de grâce.
 * Chaque abonnement est traité dans sa propre transaction.
 */
export async function expireDueSubscriptions(
  options: { now?: Date; graceSeconds?: number; limit?: number; storeId?: string } = {},
): Promise<ExpirationReport> {
  const now = options.now ?? new Date();
  const grace = options.graceSeconds ?? env().SUBSCRIPTION_GRACE_SECONDS;
  const limit = options.limit ?? 200;
  const cutoff = new Date(now.getTime() - grace * 1000);

  const due = await db.subscription.findMany({
    where: {
      status: { in: ["ACTIVE", "PAST_DUE"] },
      expiresAt: { lte: cutoff },
      ...(options.storeId ? { player: { storeId: options.storeId } } : {}),
    },
    include: { player: true },
    orderBy: { expiresAt: "asc" },
    take: limit,
  });

  const report: ExpirationReport = { expired: 0, jobsCreated: 0, failed: 0, more: due.length === limit };
  for (const sub of due) {
    try {
      // `expiresAt` revérifié dans la transition : un renouvellement concurrent l'emporte.
      const jobs = await db.$transaction((tx) => revoke(tx, sub, ["ACTIVE", "PAST_DUE"], { expiresAt: { lte: cutoff } }, now));
      if (jobs === null) continue;
      report.expired++;
      report.jobsCreated += jobs;
    } catch (err) {
      report.failed++;
      console.error(`[subscriptions] échec d'expiration ${sub.id}`, err);
    }
  }
  return report;
}
