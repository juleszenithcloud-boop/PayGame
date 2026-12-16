import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as cronPOST } from "@/app/api/cron/subscriptions/route";
import { fakeDb } from "@/test/fake-db";
import { addInterval, claimJobs, markOrderPaid, toSteamId2, type Tx } from "./delivery";
import { expireDueSubscriptions, expireSubscription, renewSubscription } from "./subscriptions";

vi.mock("@/lib/db", async () => ({ db: (await import("@/test/fake-db")).fakeDb }));

const tx = fakeDb as unknown as Tx;
const STEAM = "76561198000000000";
const DAY = 864e5;
const later = (days: number) => new Date(Date.now() + days * DAY);

/** Abonnement VIP payé (achat requireOnline + commande d'expiration). */
async function subscribed(subscriptionRef = "sub_1") {
  const server = fakeDb.seed("gameServer", { storeId: "store1", name: "S1", revokedAt: null });
  const player = fakeDb.seed("player", { storeId: "store1", username: "Tester", steamId64: STEAM, license: null, uuid: null });
  const pkg = fakeDb.seed("package", { storeId: "store1", type: "SUBSCRIPTION", billingInterval: "MONTH", billingIntervalCount: 1 });
  fakeDb.seed("packageCommand", { packageId: pkg.id, trigger: "PURCHASE", command: "grant {steamid}", requireOnline: true });
  fakeDb.seed("packageCommand", { packageId: pkg.id, trigger: "EXPIRATION", command: "revoke {steamid}", requireOnline: false });
  const order = fakeDb.seed("order", { storeId: "store1", playerId: player.id, status: "PENDING", couponId: null });
  fakeDb.seed("orderItem", { orderId: order.id, packageId: pkg.id, quantity: 1 });
  await markOrderPaid(tx, { orderId: order.id, paymentRef: "pi", subscriptionRef });
  return { server, player, pkg, order, sub: fakeDb.tables.subscription.at(-1)! };
}

const jobs = (trigger: string) => fakeDb.tables.deliveryJob.filter((j) => j.trigger === trigger);
const run = (days: number, graceSeconds = 0) => expireDueSubscriptions({ now: later(days), graceSeconds });

beforeEach(() => fakeDb.reset());

describe("dates et identifiants", () => {
  it("ajoute des mois calendaires, borné en fin de mois", () => {
    expect(addInterval(new Date("2027-01-31T10:00:00Z"), "MONTH", 1).toISOString()).toBe("2027-02-28T10:00:00.000Z");
    expect(addInterval(new Date("2027-01-15T00:00:00Z"), "MONTH", 2).toISOString()).toBe("2027-03-15T00:00:00.000Z");
    expect(addInterval(new Date("2028-02-29T00:00:00Z"), "YEAR", 1).toISOString()).toBe("2029-02-28T00:00:00.000Z");
    expect(addInterval(new Date("2027-01-01T00:00:00Z"), "WEEK", 2).toISOString()).toBe("2027-01-15T00:00:00.000Z");
  });

  it("convertit un SteamID64 en STEAM_0", () => {
    expect(toSteamId2("76561197960287930")).toBe("STEAM_0:0:11101");
    expect(toSteamId2("76561197960265729")).toBe("STEAM_0:1:0");
    expect(toSteamId2("abc")).toBe("");
    expect(toSteamId2(null)).toBe("");
  });
});

describe("cycle d'expiration et de révocation", () => {
  it("ne touche pas un abonnement en cours ou encore dans le délai de grâce", async () => {
    const s = await subscribed();
    expect((await run(10)).expired).toBe(0);
    expect((await run(33, 7 * 86_400)).expired).toBe(0);
    expect(s.sub.status).toBe("ACTIVE");
    expect(jobs("EXPIRATION")).toHaveLength(0);
  });

  it("expire, génère la révocation une seule fois et annule la livraison d'achat en attente", async () => {
    const s = await subscribed();
    expect(await run(40)).toMatchObject({ expired: 1, jobsCreated: 1, failed: 0 });
    expect(await run(41)).toMatchObject({ expired: 0, jobsCreated: 0 });

    expect(s.sub.status).toBe("EXPIRED");
    expect(jobs("EXPIRATION")).toHaveLength(1);
    expect(jobs("EXPIRATION")[0]!.command).toBe("revoke STEAM_0:0:19867136");
    expect(jobs("PURCHASE")[0]!.status).toBe("FAILED");
  });

  it("deux crons concurrents ne créent pas de doublon", async () => {
    await subscribed();
    const reports = await Promise.all([run(40), run(40)]);
    expect(reports.reduce((n, r) => n + r.expired, 0)).toBe(1);
    expect(jobs("EXPIRATION")).toHaveLength(1);
  });

  it("le job de révocation est servi au serveur même si la commande est en litige", async () => {
    const s = await subscribed();
    await run(40);
    s.order.status = "DISPUTED";
    const got = await claimJobs(s.server as never, new Set(), 10);
    expect(got.map((j) => j.trigger)).toEqual(["EXPIRATION"]);
  });

  it("ne révoque pas si un autre abonnement valide couvre le même joueur et pack", async () => {
    const s = await subscribed();
    fakeDb.seed("subscription", { playerId: s.player.id, packageId: s.pkg.id, orderId: null, expiresAt: later(90), currentPeriodEnd: later(90) });
    expect(await run(40)).toMatchObject({ expired: 1, jobsCreated: 0 });
    expect(jobs("EXPIRATION")).toHaveLength(0);
  });

  it("le webhook de fin puis le cron ne font qu'une révocation", async () => {
    await subscribed();
    await expireSubscription(tx, "sub_1");
    expect((await run(40)).expired).toBe(0);
    expect(jobs("EXPIRATION")).toHaveLength(1);
  });

  it("un renouvellement repousse l'échéance", async () => {
    const s = await subscribed();
    await renewSubscription(tx, "sub_1", later(62));
    expect((await run(40)).expired).toBe(0);
    expect(s.sub.status).toBe("ACTIVE");
  });

  it("un renouvellement tardif réactive, rend le grade, et permet une nouvelle révocation", async () => {
    const s = await subscribed();
    await expireSubscription(tx, "sub_1");
    await renewSubscription(tx, "sub_1", later(62));

    expect(s.sub.status).toBe("ACTIVE");
    expect(jobs("EXPIRATION")[0]!.status).toBe("FAILED"); // révocation non exécutée : annulée
    expect(jobs("PURCHASE").filter((j) => j.status === "QUEUED")).toHaveLength(1);

    expect((await run(70)).jobsCreated).toBe(1);
    expect(jobs("EXPIRATION")).toHaveLength(2);
  });

  it("ne réactive jamais un abonnement remboursé", async () => {
    const s = await subscribed();
    s.sub.status = "CANCELED";
    await renewSubscription(tx, "sub_1", later(62));
    expect(s.sub.status).toBe("CANCELED");
  });
});

describe("POST /api/cron/subscriptions", () => {
  const call = (auth?: string) =>
    cronPOST(new Request("http://localhost/api/cron/subscriptions", { method: "POST", headers: auth ? { authorization: auth } : {} }));

  it("exige le secret cron", async () => {
    expect((await call()).status).toBe(401);
    expect((await call("Bearer mauvais")).status).toBe(401);
    const ok = await call(`Bearer ${process.env.CRON_SECRET}`);
    expect(ok.status).toBe(200);
    expect(await ok.json()).toMatchObject({ expired: 0 });
  });
});
