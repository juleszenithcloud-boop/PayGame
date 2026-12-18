import type { CommandTrigger, DeliveryStatus, GameServer, PaymentGateway, Prisma } from "@prisma/client";
import { db } from "../db";
import { env } from "../env";
import { ApiError } from "../http";
import { recordCommission } from "./commissions";
import { emailOrderEvent } from "../email/queue";
import { emitOrderEvent } from "./webhooks-out";

export type Tx = Prisma.TransactionClient;

/** Fin de période calendaire (comme Stripe) : le 31 janvier + 1 mois donne le dernier jour de février. */
export function addInterval(from: Date, interval: "DAY" | "WEEK" | "MONTH" | "YEAR", count: number): Date {
  if (interval === "DAY" || interval === "WEEK") {
    return new Date(from.getTime() + (interval === "DAY" ? 1 : 7) * count * 864e5);
  }
  const months = interval === "MONTH" ? count : count * 12;
  const end = new Date(from);
  end.setUTCDate(1);
  end.setUTCMonth(end.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate();
  end.setUTCDate(Math.min(from.getUTCDate(), lastDay));
  return end;
}

/** SteamID64 -> format historique STEAM_0:Y:Z attendu par ULX. Chaîne vide si invalide. */
export function toSteamId2(steamId64: string | null | undefined): string {
  if (!steamId64 || !/^\d{17}$/.test(steamId64)) return "";
  const account = BigInt(steamId64) - BigInt("76561197960265728");
  return account < BigInt(0) ? "" : `STEAM_0:${account % BigInt(2)}:${account / BigInt(2)}`;
}

/** Assainit une valeur injectée dans une commande serveur (anti-injection de commandes). */
function safe(value: string | null | undefined): string {
  return (value ?? "").replace(/[^\p{L}\p{N} _.:\-]/gu, "").slice(0, 64);
}

type PlayerIds = { username: string; steamId64: string | null; license: string | null; uuid: string | null };

export function renderCommand(template: string, p: PlayerIds): string {
  return template
    .replaceAll("{username}", safe(p.username))
    .replaceAll("{steamid64}", safe(p.steamId64))
    .replaceAll("{steamid}", toSteamId2(p.steamId64))
    .replaceAll("{license}", safe(p.license))
    .replaceAll("{uuid}", safe(p.uuid));
}

/** Crée les jobs d'un package pour un déclencheur donné. Idempotent via `dedupeKey`. */
export async function enqueueCommands(
  tx: Tx,
  args: {
    orderId: string;
    orderItemId: string;
    packageId: string;
    storeId: string;
    trigger: CommandTrigger;
    player: PlayerIds;
    units: number;
    keyScope: string;
  },
): Promise<number> {
  const pkg = await tx.package.findUniqueOrThrow({
    where: { id: args.packageId },
    include: { commands: { where: { trigger: args.trigger } }, servers: true },
  });
  // Aucun serveur ciblé => tous les serveurs de la boutique.
  const serverIds = pkg.servers.length
    ? pkg.servers.map((s) => s.serverId)
    : (await tx.gameServer.findMany({ where: { storeId: args.storeId }, select: { id: true } })).map((s) => s.id);

  const data: Prisma.DeliveryJobCreateManyInput[] = [];
  for (const cmd of pkg.commands) {
    for (const serverId of serverIds) {
      for (let unit = 0; unit < args.units; unit++) {
        data.push({
          orderId: args.orderId,
          orderItemId: args.orderItemId,
          serverId,
          packageCommandId: cmd.id,
          trigger: args.trigger,
          command: renderCommand(cmd.command, args.player),
          requireOnline: cmd.requireOnline,
          dedupeKey: `${args.keyScope}:${cmd.id}:${serverId}:${unit}`,
        });
      }
    }
  }
  if (!data.length) return 0;
  const res = await tx.deliveryJob.createMany({ data, skipDuplicates: true });
  return res.count;
}

/**
 * Passe PENDING -> PAID de façon atomique puis crée les jobs de livraison.
 * Retourne false si la commande était déjà payée (rejeu) : rien n'est refait.
 */
export async function markOrderPaid(
  tx: Tx,
  args: { orderId: string; paymentRef: string | null; subscriptionRef: string | null },
): Promise<boolean> {
  const claimed = await tx.order.updateMany({
    where: { id: args.orderId, status: "PENDING" },
    data: { status: "PAID", paidAt: new Date(), gatewayPaymentRef: args.paymentRef },
  });
  if (claimed.count === 0) return false;

  const order = await tx.order.findUniqueOrThrow({
    where: { id: args.orderId },
    include: { player: true, recipient: true, items: { include: { package: true } } },
  });
  // Un cadeau est livré au bénéficiaire ; l'acheteur reste sur la commande (paiement, litiges).
  const beneficiary = order.recipient ?? order.player;

  if (order.couponId) {
    await tx.coupon.update({ where: { id: order.couponId }, data: { usedCount: { increment: 1 } } });
  }

  await recordCommission(tx, order);

  let jobCount = 0;
  let topup = 0;
  for (const item of order.items) {
    const { package: pkg } = item;
    if (pkg.type === "WALLET_TOPUP" && pkg.walletCreditCents) {
      const credit = pkg.walletCreditCents * item.quantity;
      await tx.player.update({ where: { id: order.playerId }, data: { walletBalance: { increment: credit } } });
      topup += credit;
    }
    if (pkg.type === "SUBSCRIPTION" && pkg.billingInterval) {
      const now = new Date();
      const end = addInterval(now, pkg.billingInterval, pkg.billingIntervalCount);
      await tx.subscription.create({
        data: {
          playerId: beneficiary.id,
          packageId: pkg.id,
          orderId: order.id,
          gatewaySubscriptionId: args.subscriptionRef,
          currentPeriodStart: now,
          currentPeriodEnd: end,
          expiresAt: end,
        },
      });
    }
    jobCount += await enqueueCommands(tx, {
      orderId: order.id,
      orderItemId: item.id,
      packageId: pkg.id,
      storeId: order.storeId,
      trigger: "PURCHASE",
      player: beneficiary,
      units: item.quantity,
      keyScope: `purchase:${item.id}`,
    });
  }

  if (topup > 0) {
    await tx.walletTransaction.create({ data: { playerId: order.playerId, orderId: order.id, type: "TOPUP", amountCents: topup } });
  }

  // Rien à livrer en jeu (ex. recharge wallet seule) : commande terminée.
  if (jobCount === 0) await tx.order.update({ where: { id: order.id }, data: { status: "DELIVERED" } });
  await emitOrderEvent(tx, "order.paid", order.id);
  await emailOrderEvent(tx, "order.paid", order.id);
  if (jobCount === 0) {
    await emitOrderEvent(tx, "order.delivered", order.id);
    await emailOrderEvent(tx, "order.delivered", order.id);
  }
  return true;
}

/** Remboursement signalé par une passerelle, retrouvé par sa référence de paiement. */
export async function markOrderRefunded(tx: Tx, paymentRef: string, gateway?: PaymentGateway): Promise<void> {
  const order = await tx.order.findFirst({
    where: { gatewayPaymentRef: paymentRef, ...(gateway ? { gateway } : {}) },
    select: { id: true },
  });
  if (order) await refundOrder(tx, order.id);
}

/**
 * Annule les jobs en attente, déclenche les commandes REFUND, révoque abonnements et commission,
 * reprend une recharge wallet ou recrédite un achat payé au wallet.
 * La transition vers REFUNDED est atomique : un rejeu n'a aucun effet. Retourne false dans ce cas.
 */
export async function refundOrder(tx: Tx, orderId: string): Promise<boolean> {
  const claimed = await tx.order.updateMany({
    where: { id: orderId, status: { in: ["PAID", "DELIVERED", "PARTIALLY_DELIVERED", "DISPUTED"] } },
    data: { status: "REFUNDED" },
  });
  if (claimed.count === 0) return false;

  const order = await tx.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { player: true, recipient: true, items: { include: { package: true } } },
  });
  await tx.deliveryJob.updateMany({
    where: { orderId: order.id, status: { in: ["QUEUED", "IN_PROGRESS"] }, trigger: "PURCHASE" },
    data: { status: "FAILED", executionLog: "Annulé : commande remboursée" },
  });
  await tx.creatorCommission.updateMany({
    where: { orderId: order.id, status: "EARNED" },
    data: { status: "REVERSED", reversedAt: new Date() },
  });

  let topup = 0;
  for (const item of order.items) {
    if (item.package.type === "WALLET_TOPUP" && item.package.walletCreditCents) {
      topup += item.package.walletCreditCents * item.quantity;
    }
    await enqueueCommands(tx, {
      orderId: order.id,
      orderItemId: item.id,
      packageId: item.packageId,
      storeId: order.storeId,
      trigger: "REFUND",
      player: order.recipient ?? order.player,
      units: 1,
      keyScope: `refund:${item.id}`,
    });
  }

  // Recharge remboursée : le solde peut devenir négatif si le crédit a déjà été dépensé.
  if (topup > 0) await moveWallet(tx, order.playerId, order.id, "TOPUP_REVERSAL", -topup);
  if (order.gateway === "WALLET") await moveWallet(tx, order.playerId, order.id, "REFUND", order.totalCents);

  await tx.subscription.updateMany({
    where: { orderId: order.id, status: { in: ["ACTIVE", "PAST_DUE"] } },
    data: { status: "CANCELED", expiresAt: new Date() },
  });
  await emitOrderEvent(tx, "order.refunded", order.id);
  await emailOrderEvent(tx, "order.refunded", order.id);
  return true;
}

async function moveWallet(tx: Tx, playerId: string, orderId: string, type: "TOPUP_REVERSAL" | "REFUND", amountCents: number) {
  await tx.player.update({ where: { id: playerId }, data: { walletBalance: { increment: amountCents } } });
  await tx.walletTransaction.create({ data: { playerId, orderId, type, amountCents } });
}

export async function markOrderDisputed(tx: Tx, paymentRef: string, gateway?: PaymentGateway): Promise<void> {
  await tx.order.updateMany({
    where: { gatewayPaymentRef: paymentRef, ...(gateway ? { gateway } : {}), status: { in: ["PAID", "DELIVERED", "PARTIALLY_DELIVERED"] } },
    data: { status: "DISPUTED" },
  });
}

export interface ClaimedJob {
  id: string;
  orderId: string;
  command: string;
  trigger: CommandTrigger;
  requireOnline: boolean;
  attempt: number;
  player: PlayerIds;
}

/**
 * Récupération par un serveur de jeu. Chaque job est verrouillé atomiquement
 * (QUEUED, ou IN_PROGRESS périmé) : deux polls concurrents ne reçoivent jamais le même job.
 * `onlineIds` = identifiants des joueurs connectés, requis pour les jobs `requireOnline`.
 */
export async function claimJobs(server: GameServer, onlineIds: ReadonlySet<string>, limit: number): Promise<ClaimedJob[]> {
  const now = new Date();
  const staleBefore = new Date(now.getTime() - env().DELIVERY_LOCK_SECONDS * 1000);
  const maxAttempts = env().DELIVERY_MAX_ATTEMPTS;

  // Jobs bloqués trop longtemps ou à bout de tentatives : échec définitif.
  await db.deliveryJob.updateMany({
    where: { serverId: server.id, status: "IN_PROGRESS", lockedAt: { lt: staleBefore }, attempts: { gte: maxAttempts } },
    data: { status: "FAILED", executionLog: "Aucun accusé de réception après le nombre maximal de tentatives" },
  });

  const candidates = await db.deliveryJob.findMany({
    where: {
      serverId: server.id,
      attempts: { lt: maxAttempts },
      availableAt: { lte: now },
      AND: [
        { OR: [{ status: "QUEUED" }, { status: "IN_PROGRESS", lockedAt: { lt: staleBefore } }] },
        // Les révocations (remboursement / expiration) partent quel que soit le statut de la commande.
        {
          OR: [
            { trigger: { in: ["REFUND", "EXPIRATION"] } },
            { order: { status: { in: ["PAID", "PARTIALLY_DELIVERED", "DELIVERED", "REFUNDED"] } } },
          ],
        },
      ],
    },
    include: { order: { include: { player: true, recipient: true } } },
    orderBy: { createdAt: "asc" },
    take: limit * 3,
  });

  const claimed: ClaimedJob[] = [];
  for (const job of candidates) {
    if (claimed.length >= limit) break;
    const p = job.order.recipient ?? job.order.player;
    if (job.requireOnline) {
      const ids = [p.steamId64, p.license, p.uuid].filter((v): v is string => !!v);
      if (!ids.some((id) => onlineIds.has(id))) continue;
    }
    const won = await db.deliveryJob.updateMany({
      where: { id: job.id, status: job.status, attempts: job.attempts },
      data: { status: "IN_PROGRESS", lockedAt: now, attempts: { increment: 1 } },
    });
    if (won.count === 0) continue;
    claimed.push({
      id: job.id,
      orderId: job.orderId,
      command: job.command,
      trigger: job.trigger,
      requireOnline: job.requireOnline,
      attempt: job.attempts + 1,
      player: { username: p.username, steamId64: p.steamId64, license: p.license, uuid: p.uuid },
    });
  }
  return claimed;
}

/** Accusé de réception du serveur de jeu, avec preuve d'exécution. Idempotent. */
export async function ackJob(
  server: GameServer,
  args: { jobId: string; success: boolean; log: string },
): Promise<{ status: DeliveryStatus }> {
  const job = await db.deliveryJob.findFirst({ where: { id: args.jobId, serverId: server.id } });
  if (!job) throw new ApiError(404, "Job introuvable", "not_found");
  if (job.status === "DELIVERED" || job.status === "FAILED") return { status: job.status };

  let status: DeliveryStatus;
  if (args.success) status = "DELIVERED";
  else status = job.attempts >= env().DELIVERY_MAX_ATTEMPTS ? "FAILED" : "QUEUED";

  const backoffMs = Math.min(2 ** job.attempts * 10_000, 3_600_000);
  const updated = await db.deliveryJob.updateMany({
    where: { id: job.id, status: "IN_PROGRESS" },
    data: {
      status,
      executionLog: args.log,
      lockedAt: null,
      ...(status === "DELIVERED" ? { deliveredAt: new Date() } : {}),
      ...(status === "QUEUED" ? { availableAt: new Date(Date.now() + backoffMs) } : {}),
    },
  });
  if (updated.count === 0) {
    const current = await db.deliveryJob.findUniqueOrThrow({ where: { id: job.id } });
    return { status: current.status };
  }
  // Statut et événement sortant dans la même transaction.
  await db.$transaction((tx) => refreshOrderStatus(job.orderId, tx));
  return { status };
}

/** DELIVERED si tout est livré ; PARTIALLY_DELIVERED si plus rien n'est en attente mais certains jobs ont échoué. */
export async function refreshOrderStatus(orderId: string, client: Tx = db): Promise<void> {
  const grouped = await client.deliveryJob.groupBy({
    by: ["status"],
    where: { orderId, trigger: "PURCHASE" },
    _count: true,
  });
  const n = (s: DeliveryStatus) => grouped.find((g) => g.status === s)?._count ?? 0;
  const pending = n("QUEUED") + n("IN_PROGRESS");
  if (pending > 0) return;

  const next = n("FAILED") === 0 ? "DELIVERED" : n("DELIVERED") > 0 ? "PARTIALLY_DELIVERED" : null;
  if (!next) return;
  const changed = await client.order.updateMany({
    where: { id: orderId, status: { in: ["PAID", "PARTIALLY_DELIVERED"] } },
    data: { status: next },
  });
  if (changed.count && next === "DELIVERED") {
    await emitOrderEvent(client, "order.delivered", orderId);
    await emailOrderEvent(client, "order.delivered", orderId);
  }
}
