import { afterAll, beforeAll, expect, it } from "vitest";
import { POST as checkoutPOST } from "@/app/api/checkout/route";
import { POST as tokenPOST } from "@/app/api/wallet/token/route";
import { POST as cryptoPOST } from "@/app/api/webhooks/crypto/route";
import { db } from "@/lib/db";
import { refundOrder } from "@/lib/engine/delivery";
import { signCryptoPayload } from "@/lib/providers/crypto";
import { createWorld, describeDb, type World } from "../integration";

describeDb("multi-paiements, wallet et commissions — PostgreSQL réel", () => {
  let w: World;
  let topupId: string;
  beforeAll(async () => {
    w = await createWorld();
    await db.creatorCode.create({ data: { storeId: w.storeId, code: "STREAM", commissionPercent: "10.00" } });
    const topup = await db.package.create({
      data: { storeId: w.storeId, name: "Recharge 50", type: "WALLET_TOPUP", priceCents: 5000, walletCreditCents: 5000, currency: "EUR" },
    });
    topupId = topup.id;
  });
  afterAll(async () => w?.cleanup());

  let n = 0;
  const post = (handler: (r: Request) => Promise<Response>, body: unknown, headers: Record<string, string> = {}) =>
    handler(new Request("http://localhost/x", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) }));
  const checkout = (over: Record<string, unknown>) =>
    post(checkoutPOST, {
      storeId: w.storeId,
      idempotencyKey: `${w.tag}_${++n}`,
      player: { username: "Tester", steamId64: w.player.steamId64 },
      items: [{ packageId: w.pkg.id, quantity: 1 }],
      ...over,
    });
  const webhook = (body: Record<string, unknown>) => {
    const raw = JSON.stringify(body);
    return cryptoPOST(new Request("http://localhost/x", { method: "POST", headers: { "x-paygame-signature": signCryptoPayload(raw) }, body: raw }));
  };
  const confirm = (orderId: string, over: Record<string, unknown> = {}) => ({
    id: `${w.tag}_evt_${++n}`, status: "confirmed", orderId, txHash: `${w.tag}tx${orderId}`, asset: "LTC", amountCents: 1999, currency: "EUR", ...over,
  });
  const balance = async () => (await db.player.findUniqueOrThrow({ where: { id: w.player.id } })).walletBalance;
  const orderOf = (id: string) => db.order.findUniqueOrThrow({ where: { id }, include: { jobs: true, commission: true } });
  const idOf = async (res: Response) => ((await res.json()) as { orderId: string }).orderId;
  const walletToken = async () =>
    ((await (await post(tokenPOST, { player: { username: "Tester", steamId64: w.player.steamId64 } }, { authorization: `Bearer ${w.server.apiKey}` })).json()) as { token: string }).token;

  it("refuse un moyen de paiement non activé par la boutique", async () => {
    expect((await checkout({ gateway: "crypto" })).status).toBe(422);
    await db.store.update({ where: { id: w.storeId }, data: { enabledGateways: ["STRIPE", "CRYPTO"] } });
    expect((await checkout({ gateway: "paypal" })).status).toBe(422);
  });

  it("crypto : checkout, montant insuffisant ignoré, puis paiement idempotent et commission", async () => {
    const res = await checkout({ gateway: "crypto", creatorCode: "stream" });
    expect(res.status).toBe(201);
    const id = await idOf(res);

    await webhook(confirm(id, { amountCents: 100, txHash: `${w.tag}_small` }));
    expect((await orderOf(id)).status).toBe("PENDING");

    const event = confirm(id);
    const results = await Promise.all(Array.from({ length: 5 }, () => webhook(event)));
    const bodies = (await Promise.all(results.map((r) => r.json()))) as { duplicate: boolean }[];
    expect(bodies.filter((b) => !b.duplicate)).toHaveLength(1);

    let order = await orderOf(id);
    expect(order).toMatchObject({ status: "PAID", gateway: "CRYPTO" });
    expect(order.jobs).toHaveLength(1);
    expect(order.commission).toMatchObject({ amountCents: 199, baseCents: 1999, status: "EARNED" });

    await webhook(confirm(id, { status: "refunded", amountCents: 500 })); // partiel : ignoré
    expect((await orderOf(id)).status).toBe("PAID");
    await webhook(confirm(id, { status: "refunded" }));
    order = await orderOf(id);
    expect(order.status).toBe("REFUNDED");
    expect(order.commission!.status).toBe("REVERSED");
  });

  it("une même transaction ne règle pas deux commandes, ni la commande d'une autre passerelle", async () => {
    const a = await idOf(await checkout({ gateway: "crypto" }));
    const b = await idOf(await checkout({ gateway: "crypto" }));
    await webhook(confirm(a, { txHash: `${w.tag}_shared` }));
    expect((await webhook(confirm(b, { txHash: `${w.tag}_shared` }))).status).toBe(200);
    expect((await orderOf(b)).status).toBe("PENDING");

    const stripeOrder = await db.order.create({
      data: { storeId: w.storeId, playerId: w.player.id, idempotencyKey: `${w.tag}_stripe`, gateway: "STRIPE", subtotalCents: 1999, totalCents: 1999, currency: "EUR" },
    });
    await webhook(confirm(stripeOrder.id));
    expect((await orderOf(stripeOrder.id)).status).toBe("PENDING");
  });

  it("recharge puis dépense : jeton obligatoire, pas de double débit, pas de découvert", async () => {
    const topup = await idOf(await checkout({ gateway: "crypto", items: [{ packageId: topupId, quantity: 1 }] }));
    await webhook(confirm(topup, { amountCents: 5000 }));
    expect(await balance()).toBe(5000);

    expect((await checkout({ gateway: "wallet" })).status).toBe(401);
    expect((await checkout({ gateway: "wallet", walletToken: "faux.1.jeton" })).status).toBe(401);
    const token = await walletToken();

    // Même clé rejouée en parallèle : une commande, un débit.
    const key = `${w.tag}_wallet_race`;
    const same = await Promise.all(Array.from({ length: 4 }, () => checkout({ gateway: "wallet", walletToken: token, idempotencyKey: key })));
    expect(same.every((r) => r.status === 200 || r.status === 201)).toBe(true);
    expect(await balance()).toBe(5000 - 1999);

  });

  it("solde insuffisant : 402 et aucun job ; remboursement wallet : recrédité", async () => {
    const token = await walletToken();
    await db.player.update({ where: { id: w.player.id }, data: { walletBalance: 100 } });
    expect((await checkout({ gateway: "wallet", walletToken: token })).status).toBe(402);
    expect(await balance()).toBe(100);

    await db.player.update({ where: { id: w.player.id }, data: { walletBalance: 1999 } });
    const id = await idOf(await checkout({ gateway: "wallet", walletToken: token }));
    expect((await orderOf(id)).jobs).toHaveLength(1);
    expect(await balance()).toBe(0);
    await db.$transaction((tx) => refundOrder(tx, id));
    await db.$transaction((tx) => refundOrder(tx, id));
    expect(await balance()).toBe(1999);
  });

  it("des débits concurrents ne dépassent jamais le solde", async () => {
    const token = await walletToken();
    await db.player.update({ where: { id: w.player.id }, data: { walletBalance: 2500 } });
    const results = await Promise.all(Array.from({ length: 4 }, () => checkout({ gateway: "wallet", walletToken: token })));
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.status === 402)).toHaveLength(3);
    expect(await balance()).toBe(501);
  });
});
