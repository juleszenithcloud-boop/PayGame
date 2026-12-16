import { createHmac } from "node:crypto";
import { createServer, type IncomingHttpHeaders, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { POST as checkoutPOST } from "@/app/api/checkout/route";
import { GET as orderGET } from "@/app/api/orders/[id]/route";
import { GET as v1Orders } from "@/app/api/v1/orders/route";
import { GET as v1Packages } from "@/app/api/v1/packages/route";
import { GET as v1Stats } from "@/app/api/v1/stats/route";
import { generateStoreKey } from "@/lib/api-keys";
import { db } from "@/lib/db";
import { ackJob, claimJobs, markOrderPaid, refundOrder } from "@/lib/engine/delivery";
import { processWebhookQueue } from "@/lib/engine/webhooks-out";
import { createWorld, describeDb, type World } from "../integration";

vi.mock("@/lib/providers", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/providers")>()),
  getProvider: () => ({ gateway: "STRIPE", createCheckout: async (i: { orderId: string }) => ({ gatewayRef: `cs_${i.orderId}`, url: "https://pay.test" }) }),
}));

const SECRET = "whs_integration_secret_value_123456";
const FRIEND = "76561199111111111";

describeDb("cadeaux, API v1 et webhooks sortants — PostgreSQL réel", () => {
  let w: World;
  let receiver: Server;
  let hookUrl: string;
  let respond = 200;
  const received: { headers: IncomingHttpHeaders; body: string }[] = [];
  let apiKey: string;
  let endpointId: string;
  let giftOrderId: string;

  beforeAll(async () => {
    w = await createWorld();
    receiver = createServer((req, res) => {
      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        received.push({ headers: req.headers, body });
        res.statusCode = respond;
        res.end();
      });
    });
    await new Promise<void>((ok) => receiver.listen(0, "127.0.0.1", ok));
    hookUrl = `http://127.0.0.1:${(receiver.address() as AddressInfo).port}/hook`;
    const endpoint = await db.webhookEndpoint.create({
      data: { storeId: w.storeId, url: hookUrl, secret: SECRET, events: ["order.paid", "order.delivered", "order.refunded"] },
    });
    endpointId = endpoint.id;
    const key = generateStoreKey();
    apiKey = key.key;
    await db.apiKey.create({ data: { storeId: w.storeId, name: "it", keyHash: key.hash, keyHint: key.hint } });
  });
  afterAll(async () => {
    receiver?.close();
    await w?.cleanup();
  });

  const send = () => processWebhookQueue(50, w.storeId);
  const deliveries = (event: string) => db.webhookDelivery.findMany({ where: { endpointId, event }, include: { logs: true } });
  const v1 = (handler: (r: Request) => Promise<Response>, path: string, key = apiKey) =>
    handler(new Request(`http://localhost${path}`, { headers: { authorization: `Bearer ${key}` } }));
  const checkout = (body: Record<string, unknown>) =>
    checkoutPOST(new Request("http://localhost/api/checkout", { method: "POST", body: JSON.stringify(body) }));

  it("cadeau : l'acheteur reste sur la commande, la livraison vise le bénéficiaire", async () => {
    const res = await checkout({
      storeId: w.storeId,
      idempotencyKey: `${w.tag}_gift`,
      player: { username: "Tester", steamId64: w.player.steamId64 },
      recipient: { username: "Ami", steamId64: FRIEND },
      items: [{ packageId: w.pkg.id, quantity: 1 }],
    });
    expect(res.status).toBe(201);
    giftOrderId = ((await res.json()) as { orderId: string }).orderId;
    await db.$transaction((tx) => markOrderPaid(tx, { orderId: giftOrderId, paymentRef: `${w.tag}_gift_pi`, subscriptionRef: null }));

    const order = await db.order.findUniqueOrThrow({ where: { id: giftOrderId }, include: { recipient: true, jobs: true } });
    expect(order.playerId).toBe(w.player.id);
    expect(order.recipient).toMatchObject({ username: "Ami", steamId64: FRIEND });
    expect(order.jobs.map((j) => j.command)).toEqual([`ulx adduserid ${FRIEND} vip`]);
  });

  it("suivi public : statut visible, aucune donnée sensible", async () => {
    const res = await orderGET(new Request("http://localhost/x"), { params: Promise.resolve({ id: giftOrderId }) });
    const text = await res.text();
    expect(JSON.parse(text)).toMatchObject({ status: "PAID", giftFor: "Ami", deliveries: [{ status: "QUEUED" }] });
    for (const secret of [FRIEND, w.player.steamId64, "ulx", "ipAddress", "customerEmail"]) expect(text).not.toContain(secret);
  });

  it("webhook order.paid signé HMAC, envoyé une seule fois", async () => {
    received.length = 0;
    await Promise.all([send(), send()]);
    expect(received).toHaveLength(1);
    const { headers, body } = received[0]!;
    const [, t, v1sig] = /^t=(\d+),v1=([0-9a-f]+)$/.exec(String(headers["x-paygame-signature"]))!;
    expect(v1sig).toBe(createHmac("sha256", SECRET).update(`${t}.${body}`).digest("hex"));
    expect(headers["x-paygame-event"]).toBe("order.paid");
    expect(JSON.parse(body)).toMatchObject({ type: "order.paid", data: { orderId: giftOrderId, recipient: { steamId64: FRIEND } } });
    expect((await deliveries("order.paid"))[0]).toMatchObject({ status: "DELIVERED", attempts: 1 });
  });

  it("le bénéficiaire est « en ligne » pour requireOnline, puis order.delivered est émis", async () => {
    await db.deliveryJob.updateMany({ where: { orderId: giftOrderId }, data: { requireOnline: true } });
    const server = await db.gameServer.findUniqueOrThrow({ where: { id: w.server.id } });
    expect(await claimJobs(server, new Set([w.player.steamId64]), 10)).toHaveLength(0);
    const [job] = await claimJobs(server, new Set([FRIEND]), 10);
    expect(job!.player.username).toBe("Ami");
    await ackJob(server, { jobId: job!.id, success: true, log: "ok" });
    expect(await deliveries("order.delivered")).toHaveLength(1);
  });

  it("échec : nouvel essai planifié, journalisé, puis FAILED après le dernier", async () => {
    await send(); // vide order.delivered
    respond = 500;
    await db.$transaction((tx) => refundOrder(tx, giftOrderId));
    await send();
    let [d] = await deliveries("order.refunded");
    expect(d).toMatchObject({ status: "PENDING", attempts: 1 });
    expect(d!.nextAttemptAt.getTime()).toBeGreaterThan(Date.now() + 30_000);
    expect(d!.logs[0]).toMatchObject({ httpStatus: 500, error: "HTTP 500" });

    await db.webhookDelivery.update({ where: { id: d!.id }, data: { attempts: 5, nextAttemptAt: new Date() } });
    await send();
    [d] = await deliveries("order.refunded");
    expect(d).toMatchObject({ status: "FAILED", attempts: 6 });
    respond = 200;
  });

  it("API v1 : clé obligatoire, packs, commandes du joueur (dont cadeaux) et statistiques", async () => {
    expect((await v1(v1Packages, "/api/v1/packages", "pgs_" + "x".repeat(43))).status).toBe(401);
    expect((await v1(v1Packages, "/api/v1/packages", w.server.apiKey)).status).toBe(401); // clé serveur refusée

    const packs = (await (await v1(v1Packages, "/api/v1/packages")).json()) as { packages: { name: string }[] };
    expect(packs.packages.map((p) => p.name)).toContain("VIP");

    const friend = (await (await v1(v1Orders, `/api/v1/orders?player=${FRIEND}`)).json()) as { orders: { id: string; gift: string }[] };
    expect(friend.orders).toMatchObject([{ id: giftOrderId, gift: "received" }]);
    const buyer = (await (await v1(v1Orders, `/api/v1/orders?player=${w.player.steamId64}`)).json()) as { orders: { gift: string }[] };
    expect(buyer.orders[0]!.gift).toBe("sent");

    expect(await (await v1(v1Stats, "/api/v1/stats")).json()).toMatchObject({ currency: "EUR", ordersByStatus: { REFUNDED: 1 }, revenueCents: 0 });

    await db.apiKey.updateMany({ where: { storeId: w.storeId }, data: { revokedAt: new Date() } });
    expect((await v1(v1Stats, "/api/v1/stats")).status).toBe(401);
  });
});
