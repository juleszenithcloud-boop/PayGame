import { PrismaClient } from "@prisma/client";
import { hashApiKey } from "../src/lib/server-auth";

const db = new PrismaClient();

// Clé de test FIXE (dev uniquement) : le seed est rejouable et affiche toujours la même clé.
const TEST_API_KEY = "pgk_paygame-dev-test-key-0000000000000000";

async function main() {
  // Les données de démonstration ne sont jamais créées par défaut : seulement sur demande explicite.
  if (process.env.PAYGAME_DEMO !== "1") {
    console.log("Seed ignoré : aucune donnée de démonstration créée. Pour en créer, relancez avec PAYGAME_DEMO=1.");
    return;
  }
  const user = await db.user.upsert({
    where: { email: "demo@paygame.local" },
    update: {},
    create: { email: "demo@paygame.local", name: "Demo Owner" },
  });

  const store = await db.store.upsert({
    where: { slug: "demo" },
    update: { name: "Demo Store", ownerId: user.id },
    create: { slug: "demo", name: "Demo Store", currency: "EUR", ownerId: user.id },
  });

  // Serveur : retrouvé par (boutique, nom) ; le hash est recalculé si le pepper a changé.
  const apiKeyHash = hashApiKey(TEST_API_KEY);
  const existing = await db.gameServer.findFirst({ where: { storeId: store.id, name: "Demo GMod" } });
  const server = existing
    ? await db.gameServer.update({ where: { id: existing.id }, data: { apiKeyHash, apiKeyHint: TEST_API_KEY.slice(-4) } })
    : await db.gameServer.create({
        data: { storeId: store.id, name: "Demo GMod", game: "GMOD", apiKeyHash, apiKeyHint: TEST_API_KEY.slice(-4) },
      });

  const category = await db.category.upsert({
    where: { storeId_slug: { storeId: store.id, slug: "ranks" } },
    update: { name: "Grades" },
    create: { storeId: store.id, slug: "ranks", name: "Grades" },
  });

  async function upsertPackage(
    name: string,
    data: {
      description: string;
      type: "ONE_TIME" | "SUBSCRIPTION";
      priceCents: number;
      billingInterval?: "MONTH";
      commands: { trigger: "PURCHASE" | "EXPIRATION" | "REFUND"; command: string; requireOnline?: boolean }[];
    },
  ) {
    const { commands, ...fields } = data;
    const found = await db.package.findFirst({ where: { storeId: store.id, name } });
    const pkg = found
      ? await db.package.update({ where: { id: found.id }, data: { ...fields, categoryId: category.id, active: true } })
      : await db.package.create({ data: { ...fields, name, storeId: store.id, categoryId: category.id, currency: "EUR" } });

    // Commandes : remplacées pour rester identiques à chaque exécution.
    await db.packageCommand.deleteMany({ where: { packageId: pkg.id } });
    await db.packageCommand.createMany({
      data: commands.map((c, position) => ({ packageId: pkg.id, position, requireOnline: false, ...c })),
    });
    await db.packageServer.createMany({ data: [{ packageId: pkg.id, serverId: server.id }], skipDuplicates: true });
    return pkg;
  }

  const oneTime = await upsertPackage("VIP Permanent", {
    description: "Grade VIP à vie.",
    type: "ONE_TIME",
    priceCents: 1999,
    commands: [
      { trigger: "PURCHASE", command: "ulx adduserid \"{steamid}\" vip" },
      { trigger: "REFUND", command: "ulx removeuserid \"{steamid}\"" },
    ],
  });
  const sub = await upsertPackage("VIP Mensuel", {
    description: "Grade VIP, renouvelé chaque mois.",
    type: "SUBSCRIPTION",
    priceCents: 499,
    billingInterval: "MONTH",
    commands: [
      { trigger: "PURCHASE", command: "ulx adduserid \"{steamid}\" vip", requireOnline: true },
      { trigger: "EXPIRATION", command: "ulx removeuserid \"{steamid}\"" },
      { trigger: "REFUND", command: "ulx removeuserid \"{steamid}\"" },
    ],
  });

  // Codes normalisés en MAJUSCULES (le checkout recherche en majuscules).
  const couponCode = "WELCOME10";
  await db.coupon.upsert({
    where: { storeId_code: { storeId: store.id, code: couponCode } },
    update: { percentOff: 10, active: true },
    create: { storeId: store.id, code: couponCode, percentOff: 10 },
  });
  const creatorCode = "DEMOCREATOR";
  await db.creatorCode.upsert({
    where: { storeId_code: { storeId: store.id, code: creatorCode } },
    update: { commissionPercent: 10, active: true },
    create: { storeId: store.id, code: creatorCode, commissionPercent: 10, creatorId: user.id },
  });

  const line = "─".repeat(64);
  console.log(`\n${line}\n PayGame — seed terminé\n${line}`);
  console.log(` storeId        ${store.id}`);
  console.log(` serveur        ${server.name} (${server.id})`);
  console.log(` API KEY (test) ${TEST_API_KEY}`);
  console.log(` package unique ${oneTime.id}`);
  console.log(` package abo    ${sub.id}`);
  console.log(` code promo     ${couponCode}   code créateur  ${creatorCode}`);
  console.log(`${line}\n`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
