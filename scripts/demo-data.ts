/**
 * Données de démonstration pour /admin.
 *   npm run db:demo         (re)crée la démo — nettoie d'abord, donc relançable
 *   npm run db:demo:clean   supprime uniquement la démo
 *
 * La démo vit dans la boutique gérée par l'admin mais reste identifiable : clés d'idempotence
 * `demodata_…`, joueurs et codes dédiés, et un serveur/packs « [Démo] » (jamais envoyés à un vrai serveur).
 */
import { randomBytes } from "node:crypto";
import type { CommandTrigger, PaymentGateway } from "@prisma/client";
import { db } from "../src/lib/db";
import { markOrderDisputed, markOrderPaid, refreshOrderStatus, refundOrder } from "../src/lib/engine/delivery";
import { payWithWallet } from "../src/lib/engine/wallet";
import { generateApiKey } from "../src/lib/server-auth";

const KEY = "demodata_";
const PREFIX = "[Démo] ";
const CODES = ["DEMO_STREAMER", "DEMO_YOUTUBE"];
const PLAYERS = ["Kylian", "Manon", "Sofiane", "Léa", "Nathan"].map((username, i) => ({
  username,
  steamId64: `7656119900000000${i + 1}`,
}));

function assertLocal() {
  const host = new URL(process.env.DATABASE_URL ?? "").hostname;
  if (!["localhost", "127.0.0.1", "db"].includes(host) && process.env.ALLOW_REMOTE_DEMO !== "1") {
    throw new Error(`Base non locale (${host}) : définissez ALLOW_REMOTE_DEMO=1 pour forcer.`);
  }
}

async function clean(storeId: string) {
  const orders = { storeId, idempotencyKey: { startsWith: KEY } };
  const players = { storeId, steamId64: { in: PLAYERS.map((p) => p.steamId64) } };

  await db.walletTransaction.deleteMany({ where: { player: players } });
  await db.subscription.deleteMany({ where: { order: orders } });
  await db.order.deleteMany({ where: orders }); // cascade : lignes, jobs, commissions
  // Un joueur qui aurait des commandes hors démo est conservé.
  await db.player.deleteMany({ where: { ...players, orders: { none: {} } } });
  await db.package.deleteMany({ where: { storeId, name: { startsWith: PREFIX }, orderItems: { none: {} } } });
  await db.gameServer.deleteMany({ where: { storeId, name: { startsWith: PREFIX } } });
  await db.creatorCode.deleteMany({ where: { storeId, code: { in: CODES }, orders: { none: {} } } });
}

async function create(storeId: string, currency: string) {
  // Clé aléatoire jamais affichée : aucun serveur ne peut récupérer les jobs de démo.
  const { hash, hint } = generateApiKey();
  const server = await db.gameServer.create({
    data: { storeId, name: `${PREFIX}Serveur DarkRP`, game: "GMOD", apiKeyHash: hash, apiKeyHint: hint },
  });

  const pack = (name: string, priceCents: number, extra: { walletCreditCents?: number } = {}) =>
    db.package.create({
      data: {
        storeId,
        name: PREFIX + name,
        priceCents,
        currency,
        active: false, // invisible dans la boutique publique
        type: extra.walletCreditCents ? "WALLET_TOPUP" : "ONE_TIME",
        ...extra,
        servers: { create: [{ serverId: server.id }] },
        commands: extra.walletCreditCents
          ? undefined
          : {
              create: (["PURCHASE", "REFUND"] as CommandTrigger[]).map((trigger) => ({
                trigger,
                command: `ulx ${trigger === "PURCHASE" ? "adduserid" : "removeuserid"} "{steamid}" ${name.split(" ")[0]!.toLowerCase()}`,
              })),
            },
      },
    });
  const vip = await pack("VIP Or", 1499);
  const mvp = await pack("MVP Légende", 2999);
  const coins = await pack("Kit Starter", 499);
  const topup = await pack("Recharge 40 €", 4000, { walletCreditCents: 4000 });

  const [streamer, youtube] = await Promise.all(
    CODES.map((code, i) => db.creatorCode.create({ data: { storeId, code, commissionPercent: i === 0 ? 10 : 15 } })),
  );
  const players = await Promise.all(
    PLAYERS.map((p) =>
      db.player.upsert({
        where: { storeId_steamId64: { storeId, steamId64: p.steamId64 } },
        update: {},
        create: { storeId, ...p },
      }),
    ),
  );

  let n = 0;
  async function order(o: {
    player: number;
    pkg: { id: string; name: string; priceCents: number };
    gateway?: PaymentGateway;
    quantity?: number;
    code?: { id: string };
    daysAgo: number;
  }) {
    const total = o.pkg.priceCents * (o.quantity ?? 1);
    return db.order.create({
      data: {
        storeId,
        playerId: players[o.player]!.id,
        idempotencyKey: `${KEY}${++n}_${randomBytes(4).toString("hex")}`,
        gateway: o.gateway ?? "STRIPE",
        subtotalCents: total,
        totalCents: total,
        currency,
        creatorCodeId: o.code?.id,
        ipAddress: "203.0.113.10",
        createdAt: new Date(Date.now() - o.daysAgo * 864e5),
        items: { create: [{ packageId: o.pkg.id, name: o.pkg.name, unitPriceCents: o.pkg.priceCents, quantity: o.quantity ?? 1 }] },
      },
    });
  }
  const pay = (id: string) => db.$transaction((tx) => markOrderPaid(tx, { orderId: id, paymentRef: `${KEY}${id}`, subscriptionRef: null }));

  /** Simule les accusés de réception du serveur de jeu. */
  async function deliver(orderId: string, outcomes: ("ok" | "fail")[]) {
    const jobs = await db.deliveryJob.findMany({ where: { orderId, trigger: "PURCHASE" }, orderBy: { createdAt: "asc" } });
    for (const [i, job] of jobs.entries()) {
      const outcome = outcomes[i];
      if (!outcome) continue;
      await db.deliveryJob.update({
        where: { id: job.id },
        data:
          outcome === "ok"
            ? { status: "DELIVERED", attempts: 1, deliveredAt: new Date(), executionLog: `envoyée à la console : ${job.command}` }
            : { status: "FAILED", attempts: 5, executionLog: "ULib : groupe introuvable sur le serveur (5 tentatives)" },
      });
    }
    await refreshOrderStatus(orderId);
  }

  // Recharges : créent les soldes et le journal wallet.
  for (const [player, daysAgo] of [[0, 12], [1, 9], [2, 6]] as const) {
    await pay((await order({ player, pkg: topup, daysAgo })).id);
  }

  const delivered = await order({ player: 3, pkg: mvp, code: streamer, daysAgo: 8 });
  await pay(delivered.id);
  await deliver(delivered.id, ["ok"]);

  const partial = await order({ player: 4, pkg: coins, quantity: 2, code: youtube, daysAgo: 5 });
  await pay(partial.id);
  await deliver(partial.id, ["ok", "fail"]);

  const paid = await order({ player: 3, pkg: vip, gateway: "PAYPAL", code: youtube, daysAgo: 1 });
  await pay(paid.id); // job encore en file

  // Remboursée : la commission associée est annulée.
  const refunded = await order({ player: 4, pkg: mvp, code: streamer, daysAgo: 4 });
  await pay(refunded.id);
  await deliver(refunded.id, ["ok"]);
  await db.$transaction((tx) => refundOrder(tx, refunded.id));

  const disputed = await order({ player: 2, pkg: vip, daysAgo: 3 });
  await pay(disputed.id);
  await deliver(disputed.id, ["ok"]);
  await db.$transaction((tx) => markOrderDisputed(tx, `${KEY}${disputed.id}`));

  // Achats au wallet : remboursables depuis l'admin.
  for (const [player, pkg, daysAgo] of [[0, mvp, 2], [1, vip, 0.2]] as const) {
    const o = await order({ player, pkg, gateway: "WALLET", code: streamer, daysAgo });
    await payWithWallet(o.id);
    if (player === 0) await deliver(o.id, ["ok"]);
  }

  // À traiter à la main dans l'admin / en attente.
  await order({ player: 4, pkg: mvp, gateway: "CRYPTO", code: youtube, daysAgo: 0.05 });
  await order({ player: 1, pkg: coins, daysAgo: 0.02 });

  return n;
}

async function main() {
  assertLocal();
  const store = await db.store.findFirst({ orderBy: { createdAt: "asc" } });
  if (!store) throw new Error("Aucune boutique : lancez d'abord `npm run db:seed`.");

  await clean(store.id);
  if (process.argv.includes("--clean")) {
    console.log(`[démo] données supprimées de la boutique « ${store.slug} ».`);
    return;
  }
  const count = await create(store.id, store.currency);
  console.log(`[démo] ${count} commandes créées dans « ${store.slug} ». Nettoyage : npm run db:demo:clean`);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
