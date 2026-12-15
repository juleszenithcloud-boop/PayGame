import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { POST as checkoutPOST } from "@/app/api/checkout/route";
import { db } from "@/lib/db";
import { createWorld, describeDb, type World } from "../integration";

// Seule la passerelle est simulée (pas d'appel réseau à Stripe) ; Prisma/PostgreSQL sont réels.
vi.mock("@/lib/providers", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/providers")>()),
  getProvider: () => ({
    gateway: "STRIPE",
    createCheckout: async (i: { orderId: string }) => ({ gatewayRef: `cs_${i.orderId}`, url: `https://pay.test/${i.orderId}` }),
    parseWebhook: () => {
      throw new Error("non utilisé");
    },
  }),
}));

describeDb("POST /api/checkout — PostgreSQL réel", () => {
  let w: World;
  beforeAll(async () => {
    w = await createWorld();
    await db.coupon.create({ data: { storeId: w.storeId, code: "WELCOME10", percentOff: 10 } });
  });
  afterAll(async () => w?.cleanup());

  const body = (over: Record<string, unknown> = {}) => ({
    storeId: w.storeId,
    idempotencyKey: `${w.tag}_default_key`,
    player: { username: "Tester", steamId64: w.player.steamId64 },
    items: [{ packageId: w.pkg.id, quantity: 2 }],
    ...over,
  });
  const post = (b: unknown) =>
    checkoutPOST(new Request("http://localhost/api/checkout", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) }));
  const orders = () => db.order.findMany({ where: { storeId: w.storeId }, include: { items: true } });

  it("crée une commande PENDING avec lignes figées, totaux, preuve client et URL de paiement", async () => {
    const res = await post(body({ idempotencyKey: `${w.tag}_create`, customerEmail: "joueur@example.com" }));
    expect(res.status).toBe(201);
    const { orderId, paymentUrl } = (await res.json()) as { orderId: string; paymentUrl: string };
    expect(paymentUrl).toBe(`https://pay.test/${orderId}`);

    const order = await db.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
    expect(order).toMatchObject({
      status: "PENDING",
      gateway: "STRIPE",
      gatewayRef: `cs_${orderId}`,
      paymentUrl,
      subtotalCents: 2 * 1999,
      discountCents: 0,
      totalCents: 2 * 1999,
      currency: "EUR",
      customerEmail: "joueur@example.com",
      playerId: w.player.id,
    });
    expect(order.items).toHaveLength(1);
    expect(order.items[0]).toMatchObject({ packageId: w.pkg.id, name: "VIP", unitPriceCents: 1999, quantity: 2 });
  });

  it("rejouer la même clé d'idempotence retourne la même commande, sans doublon", async () => {
    const b = body({ idempotencyKey: `${w.tag}_replay` });
    const first = (await (await post(b)).json()) as { orderId: string; paymentUrl: string };
    const again = await post(b);
    expect(again.status).toBe(200);
    expect(await again.json()).toEqual(first);
    expect((await orders()).filter((o) => o.idempotencyKey === `${w.tag}_replay`)).toHaveLength(1);
  });

  it("des requêtes concurrentes avec la même clé ne créent qu'une seule commande", async () => {
    const b = body({ idempotencyKey: `${w.tag}_race` });
    const results = await Promise.all(Array.from({ length: 6 }, () => post(b)));
    expect(results.map((r) => r.status).every((s) => s === 200 || s === 201)).toBe(true);
    const ids = new Set(await Promise.all(results.map(async (r) => ((await r.json()) as { orderId: string }).orderId)));
    expect(ids.size).toBe(1);
    expect((await orders()).filter((o) => o.idempotencyKey === `${w.tag}_race`)).toHaveLength(1);
  });

  it("applique le code promo (10 %) et enregistre le total remisé", async () => {
    const res = await post(body({ idempotencyKey: `${w.tag}_coupon`, couponCode: "welcome10" }));
    const { orderId } = (await res.json()) as { orderId: string };
    const order = await db.order.findUniqueOrThrow({ where: { id: orderId } });
    expect(order.couponId).not.toBeNull();
    expect(order.discountCents).toBe(Math.floor((2 * 1999 * 10) / 100));
    expect(order.totalCents).toBe(2 * 1999 - order.discountCents);
  });

  it("refuse une requête invalide (400) ou un pack d'une autre boutique (422) sans rien écrire", async () => {
    const before = (await orders()).length;
    expect((await post(body({ idempotencyKey: `${w.tag}_bad`, player: { username: "x" } }))).status).toBe(400);
    expect((await post(body({ idempotencyKey: `${w.tag}_ghost`, items: [{ packageId: "inconnu", quantity: 1 }] }))).status).toBe(422);
    expect(await orders()).toHaveLength(before);
  });

  it("un abonnement doit être acheté seul (422)", async () => {
    const sub = await db.package.create({
      data: { storeId: w.storeId, name: "VIP mensuel", type: "SUBSCRIPTION", billingInterval: "MONTH", priceCents: 499, currency: "EUR" },
    });
    const res = await post(body({ idempotencyKey: `${w.tag}_sub`, items: [{ packageId: sub.id, quantity: 1 }, { packageId: w.pkg.id, quantity: 1 }] }));
    expect(res.status).toBe(422);
  });
});
