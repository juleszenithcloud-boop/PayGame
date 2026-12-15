import { randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { describe } from "vitest";
import { db } from "@/lib/db";
import { generateApiKey } from "@/lib/server-auth";

/**
 * Support des tests d'intégration contre un vrai PostgreSQL.
 * - Sonde la base une fois ; si elle est injoignable, toute la suite est SKIPPÉE avec un message explicite.
 * - Refuse les hôtes non locaux (garde-fou anti-pollution) sauf ALLOW_REMOTE_INTEGRATION=1.
 * - Chaque suite travaille dans sa propre boutique (tag aléatoire) et la supprime ensuite.
 */

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]", "db", "host.docker.internal"]);

async function probe(): Promise<{ ok: true } | { ok: false; reason: string }> {
  const url = process.env.DATABASE_URL ?? "";
  let host = "";
  try {
    host = new URL(url).hostname;
  } catch {
    return { ok: false, reason: "DATABASE_URL absente ou invalide" };
  }
  if (!LOCAL_HOSTS.has(host) && process.env.ALLOW_REMOTE_INTEGRATION !== "1") {
    return { ok: false, reason: `hôte « ${host} » non local (définissez ALLOW_REMOTE_INTEGRATION=1 pour forcer)` };
  }

  const client = new PrismaClient({ datasources: { db: { url } } });
  try {
    await Promise.race([
      client.$queryRaw`SELECT 1`,
      new Promise((_, reject) => setTimeout(() => reject(new Error("délai de connexion dépassé (5 s)")), 5000)),
    ]);
    try {
      await client.$queryRaw`SELECT 1 FROM "Order" LIMIT 1`;
    } catch {
      return { ok: false, reason: "schéma absent : lancez `npx prisma db push`" };
    }
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message.split("\n").filter(Boolean).pop() : String(err);
    return { ok: false, reason: `PostgreSQL injoignable (${msg}) : lancez \`docker compose up -d db\`` };
  } finally {
    await client.$disconnect().catch(() => undefined);
  }
}

export const dbProbe = await probe();

if (!dbProbe.ok) console.warn(`\n[integration] SKIP — ${dbProbe.reason}\n`);

/** `describe` normal si la base répond, sinon `describe.skip` avec la raison dans le titre. */
export function describeDb(name: string, fn: () => void): void {
  if (dbProbe.ok) describe(name, fn);
  else describe.skip(`${name} — ignoré : ${dbProbe.reason}`, fn);
}

export interface World {
  tag: string;
  userId: string;
  storeId: string;
  server: { id: string; apiKey: string };
  server2: { id: string; apiKey: string };
  player: { id: string; steamId64: string };
  pkg: { id: string; commandId: string };
  cleanup: () => Promise<void>;
}

/** Boutique isolée : 2 serveurs, 1 joueur, 1 pack VIP (commande d'achat) ciblant le serveur 1. */
export async function createWorld(): Promise<World> {
  const tag = `it_${randomBytes(5).toString("hex")}`;
  const user = await db.user.create({ data: { email: `${tag}@paygame.test` } });
  const store = await db.store.create({ data: { slug: tag, name: `Test ${tag}`, ownerId: user.id } });

  const mkServer = async (name: string) => {
    const { key, hash, hint } = generateApiKey();
    const s = await db.gameServer.create({ data: { storeId: store.id, name, game: "GMOD", apiKeyHash: hash, apiKeyHint: hint } });
    return { id: s.id, apiKey: key };
  };
  const server = await mkServer("S1");
  const server2 = await mkServer("S2");

  const steamId64 = `7656119${Math.floor(Math.random() * 1e10).toString().padStart(10, "0")}`;
  const player = await db.player.create({ data: { storeId: store.id, username: "Tester", steamId64 } });
  const pkg = await db.package.create({
    data: {
      storeId: store.id,
      name: "VIP",
      priceCents: 1999,
      currency: "EUR",
      servers: { create: [{ serverId: server.id }] },
      commands: { create: [{ trigger: "PURCHASE", command: "ulx adduserid {steamid64} vip" }] },
    },
    include: { commands: true },
  });

  return {
    tag,
    userId: user.id,
    storeId: store.id,
    server,
    server2,
    player: { id: player.id, steamId64 },
    pkg: { id: pkg.id, commandId: pkg.commands[0]!.id },
    async cleanup() {
      // Ordre explicite : certaines relations (Order -> Player, OrderItem -> Package) sont RESTRICT.
      await db.deliveryJob.deleteMany({ where: { order: { storeId: store.id } } });
      await db.subscription.deleteMany({ where: { player: { storeId: store.id } } });
      await db.orderItem.deleteMany({ where: { order: { storeId: store.id } } });
      await db.order.deleteMany({ where: { storeId: store.id } });
      await db.processedWebhookEvent.deleteMany({ where: { eventId: { startsWith: tag } } });
      await db.store.delete({ where: { id: store.id } }); // cascade : serveurs, joueurs, packs, codes…
      await db.user.delete({ where: { id: user.id } });
    },
  };
}

/** Commande directement en base, avec une ligne pour le pack VIP. */
export async function createOrder(
  w: World,
  over: { status?: "PENDING" | "PAID"; quantity?: number; paymentRef?: string } = {},
) {
  return db.order.create({
    data: {
      storeId: w.storeId,
      playerId: w.player.id,
      idempotencyKey: `${w.tag}_${randomBytes(6).toString("hex")}`,
      gateway: "STRIPE",
      status: over.status ?? "PENDING",
      gatewayPaymentRef: over.paymentRef ?? null,
      subtotalCents: 1999 * (over.quantity ?? 1),
      totalCents: 1999 * (over.quantity ?? 1),
      currency: "EUR",
      items: { create: [{ packageId: w.pkg.id, name: "VIP", unitPriceCents: 1999, quantity: over.quantity ?? 1 }] },
    },
    include: { items: true },
  });
}
