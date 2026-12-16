import { afterAll, beforeAll, expect, it } from "vitest";
import { db } from "@/lib/db";
import { markOrderPaid } from "@/lib/engine/delivery";
import { expireDueSubscriptions, renewSubscription } from "@/lib/engine/subscriptions";
import { createOrder, createWorld, describeDb, type World } from "../integration";

describeDb("expiration des abonnements — PostgreSQL réel", () => {
  let w: World;
  beforeAll(async () => {
    w = await createWorld();
    await db.package.update({ where: { id: w.pkg.id }, data: { type: "SUBSCRIPTION", billingInterval: "MONTH" } });
    await db.packageCommand.create({ data: { packageId: w.pkg.id, trigger: "EXPIRATION", command: "revoke {steamid}" } });
  });
  afterAll(async () => w?.cleanup());

  const DAY = 864e5;
  // Limité à la boutique du test : ne touche jamais les abonnements d'autres données.
  const run = (days: number) => expireDueSubscriptions({ now: new Date(Date.now() + days * DAY), graceSeconds: 0, storeId: w.storeId });
  const jobs = (orderId: string, trigger: "PURCHASE" | "EXPIRATION") => db.deliveryJob.findMany({ where: { orderId, trigger } });

  it("expire sans doublon même avec des crons concurrents, puis réactive au renouvellement", async () => {
    const order = await createOrder(w);
    const ref = `${w.tag}_sub`;
    await db.$transaction((tx) => markOrderPaid(tx, { orderId: order.id, paymentRef: `${w.tag}_pi`, subscriptionRef: ref }));
    expect((await run(1)).expired).toBe(0);

    const reports = await Promise.all([run(40), run(40), run(40)]);
    expect(reports.reduce((n, r) => n + r.expired, 0)).toBe(1);
    expect(reports.every((r) => r.failed === 0)).toBe(true);
    expect((await db.subscription.findUniqueOrThrow({ where: { gatewaySubscriptionId: ref } })).status).toBe("EXPIRED");
    expect(await jobs(order.id, "EXPIRATION")).toHaveLength(1);
    expect((await jobs(order.id, "PURCHASE")).map((j) => j.status)).toEqual(["FAILED"]);

    await db.$transaction((tx) => renewSubscription(tx, ref, new Date(Date.now() + 62 * DAY)));
    expect((await db.subscription.findUniqueOrThrow({ where: { gatewaySubscriptionId: ref } })).status).toBe("ACTIVE");
    expect((await jobs(order.id, "PURCHASE")).filter((j) => j.status === "QUEUED")).toHaveLength(1);

    expect((await run(70)).jobsCreated).toBe(1);
    expect(await jobs(order.id, "EXPIRATION")).toHaveLength(2);
  });
});
