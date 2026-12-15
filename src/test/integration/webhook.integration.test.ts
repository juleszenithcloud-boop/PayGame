import Stripe from "stripe";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { POST as webhookPOST } from "@/app/api/webhooks/stripe/route";
import { db } from "@/lib/db";
import { createOrder, createWorld, describeDb, type World } from "../integration";

const SECRET = process.env.STRIPE_WEBHOOK_SECRET!;
const stripe = new Stripe("sk_test_unit");

describeDb("POST /api/webhooks/stripe — PostgreSQL réel", () => {
  let w: World;
  beforeAll(async () => {
    w = await createWorld();
  });
  afterAll(async () => w?.cleanup());

  let n = 0;
  const eventId = (label: string) => `${w.tag}_${label}_${++n}`;

  /** Requête signée comme Stripe (vraie vérification HMAC côté route). */
  function signed(id: string, type: string, object: Record<string, unknown>, secret = SECRET) {
    const payload = JSON.stringify({ id, object: "event", api_version: "2024-12-18.acacia", created: Math.floor(Date.now() / 1000), livemode: false, pending_webhooks: 0, request: { id: null, idempotency_key: null }, type, data: { object } });
    const signature = stripe.webhooks.generateTestHeaderString({ payload, secret });
    return new Request("http://localhost/api/webhooks/stripe", { method: "POST", headers: { "stripe-signature": signature }, body: payload });
  }
  const completed = (orderId: string, pi: string) => ({ id: "cs_x", object: "checkout.session", client_reference_id: orderId, payment_status: "paid", payment_intent: pi, subscription: null });
  const markers = (id: string) => db.processedWebhookEvent.count({ where: { gateway: "STRIPE", eventId: id } });
  const jobsOf = (orderId: string) => db.deliveryJob.findMany({ where: { orderId } });

  it("rejette une signature invalide (400) sans rien modifier", async () => {
    const order = await createOrder(w);
    const id = eventId("badsig");
    const res = await webhookPOST(signed(id, "checkout.session.completed", completed(order.id, "pi_bad"), "whsec_autre_secret"));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "invalid_signature" });
    expect(await markers(id)).toBe(0);
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PENDING");
  });

  it("rejette une requête sans en-tête de signature (400)", async () => {
    const res = await webhookPOST(new Request("http://localhost/api/webhooks/stripe", { method: "POST", body: "{}" }));
    expect(res.status).toBe(400);
  });

  it("paiement confirmé : commande PAID, jobs créés, événement enregistré", async () => {
    const order = await createOrder(w, { quantity: 2 });
    const id = eventId("paid");
    const res = await webhookPOST(signed(id, "checkout.session.completed", completed(order.id, "pi_ok")));
    expect(await res.json()).toEqual({ received: true, duplicate: false });

    const after = await db.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(after).toMatchObject({ status: "PAID", gatewayPaymentRef: "pi_ok" });
    expect(after.paidAt).toBeInstanceOf(Date);
    const jobs = await jobsOf(order.id);
    expect(jobs).toHaveLength(2); // 1 commande × 1 serveur × quantité 2
    expect(jobs.every((j) => j.status === "QUEUED" && j.serverId === w.server.id && j.command === `ulx adduserid ${w.player.steamId64} vip`)).toBe(true);
    expect(new Set(jobs.map((j) => j.dedupeKey)).size).toBe(2);
    expect(await markers(id)).toBe(1);
  });

  it("idempotence : le même event.id n'est jamais traité deux fois", async () => {
    const order = await createOrder(w);
    const id = eventId("dup");
    const req = () => signed(id, "checkout.session.completed", completed(order.id, "pi_dup"));
    expect(await (await webhookPOST(req())).json()).toEqual({ received: true, duplicate: false });
    expect(await (await webhookPOST(req())).json()).toEqual({ received: true, duplicate: true });
    expect(await jobsOf(order.id)).toHaveLength(1);
    expect(await markers(id)).toBe(1);
  });

  it("des livraisons concurrentes du même événement n'ont qu'un seul effet", async () => {
    const order = await createOrder(w);
    const id = eventId("race");
    const results = await Promise.all(Array.from({ length: 6 }, () => webhookPOST(signed(id, "checkout.session.completed", completed(order.id, "pi_race")))));
    const bodies = (await Promise.all(results.map((r) => r.json()))) as { duplicate: boolean }[];
    expect(bodies.filter((b) => !b.duplicate)).toHaveLength(1);
    expect(await markers(id)).toBe(1);
    expect(await jobsOf(order.id)).toHaveLength(1);
  });

  it("un autre événement pour la même commande déjà payée ne recrée pas de jobs", async () => {
    const order = await createOrder(w);
    await webhookPOST(signed(eventId("first"), "checkout.session.completed", completed(order.id, "pi_twice")));
    const second = eventId("second");
    const res = await webhookPOST(signed(second, "checkout.session.async_payment_succeeded", completed(order.id, "pi_twice")));
    expect(await res.json()).toEqual({ received: true, duplicate: false });
    expect(await jobsOf(order.id)).toHaveLength(1);
    expect(await markers(second)).toBe(1);
  });

  it("remboursement : commande REFUNDED et jobs d'achat en attente annulés", async () => {
    const order = await createOrder(w);
    await webhookPOST(signed(eventId("pay"), "checkout.session.completed", completed(order.id, "pi_refund")));
    const res = await webhookPOST(signed(eventId("refund"), "charge.refunded", { id: "ch_1", object: "charge", payment_intent: "pi_refund" }));
    expect(res.status).toBe(200);
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("REFUNDED");
    expect((await jobsOf(order.id)).every((j) => j.status === "FAILED")).toBe(true);
  });

  it("litige : commande DISPUTED", async () => {
    const order = await createOrder(w);
    await webhookPOST(signed(eventId("pay"), "checkout.session.completed", completed(order.id, "pi_dispute")));
    await webhookPOST(signed(eventId("dispute"), "charge.dispute.created", { id: "dp_1", object: "dispute", payment_intent: "pi_dispute" }));
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("DISPUTED");
  });

  it("événement ignoré : 200, enregistré, aucune commande touchée", async () => {
    const order = await createOrder(w);
    const id = eventId("ignored");
    const res = await webhookPOST(signed(id, "customer.created", { id: "cus_1", object: "customer" }));
    expect(res.status).toBe(200);
    expect(await markers(id)).toBe(1);
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PENDING");
  });
});
